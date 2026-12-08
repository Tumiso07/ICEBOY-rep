import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { config } from '../config.js';
import { getSetting, calculateShipping } from './settings.js';
import { sendOrderConfirmation } from './email.js';

export const ORDER_INCLUDE = {
  items: true,
  history: { orderBy: { createdAt: 'asc' } },
};

function newOrderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `IB-${ymd}-${rand}`;
}

// Signed, expiring token that lets a guest view one order (confirmation page / retry payment).
export const orderAccessToken = (orderNumber) =>
  jwt.sign({ ord: orderNumber, typ: 'order' }, config.jwt.secret, { expiresIn: '30d' });

export function readOrderAccessToken(token) {
  try {
    const p = jwt.verify(token, config.jwt.secret);
    if (p.typ !== 'order') throw new Error();
    return p.ord;
  } catch {
    throw new HttpError(404, 'This order link is invalid or has expired. Use "Track order" instead.');
  }
}

/**
 * Creates a PENDING order. Prices, shipping and totals are ALWAYS computed here from the database –
 * anything price-related sent by the browser is ignored.
 */
export async function createOrder(input, userId) {
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, isActive: true },
    include: { images: { orderBy: { position: 'asc' }, take: 1 } },
  });

  const lines = [];
  const qtyByProduct = {};
  for (const item of input.items) {
    const p = products.find((x) => x.id === item.productId);
    if (!p) throw new HttpError(400, 'One of the products in your cart is no longer available.');
    const sizes = Array.isArray(p.sizes) ? p.sizes : [];
    const colors = Array.isArray(p.colors) ? p.colors : [];
    if (sizes.length && !sizes.includes(item.size)) throw new HttpError(400, `Please choose a valid size for ${p.name}.`);
    if (colors.length && !colors.some((c) => c.name === item.color)) throw new HttpError(400, `Please choose a valid colour for ${p.name}.`);
    qtyByProduct[p.id] = (qtyByProduct[p.id] || 0) + item.quantity;
    lines.push({
      productId: p.id,
      name: p.name,
      image: p.images[0]?.url || null,
      price: p.price,
      quantity: item.quantity,
      size: sizes.length ? item.size : null,
      color: colors.length ? item.color : null,
    });
  }
  for (const [pid, qty] of Object.entries(qtyByProduct)) {
    const p = products.find((x) => x.id === Number(pid));
    if (p.stock < qty) {
      throw new HttpError(409, p.stock > 0 ? `Only ${p.stock} of ${p.name} left in stock.` : `${p.name} is sold out.`);
    }
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const shipping = await getSetting('shipping');
  const shippingCost = calculateShipping(shipping, input.deliveryMethod, subtotal);
  if (shippingCost === null) throw new HttpError(400, 'That delivery method is not available.');

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.order.create({
        data: {
          orderNumber: newOrderNumber(),
          userId: userId || null,
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          address: input.address,
          city: input.city,
          province: input.province,
          postalCode: input.postalCode,
          deliveryMethod: input.deliveryMethod,
          subtotal,
          shippingCost,
          total: subtotal + shippingCost,
          items: { create: lines },
          history: { create: { status: 'PENDING', note: 'Order placed – awaiting payment' } },
        },
        include: ORDER_INCLUDE,
      });
    } catch (err) {
      if (err.code !== 'P2002') throw err; // retry only on order-number collision
    }
  }
  throw new HttpError(500, 'Could not create order, please try again.');
}

/** Idempotent: marks an order paid, deducts stock once, sends confirmation email. */
export async function markOrderPaid(orderNumber, { reference, note }) {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { orderNumber }, include: { items: true } });
    if (!order || order.paymentStatus === 'PAID') return null;

    if (!order.stockDeducted) {
      for (const item of order.items) {
        if (!item.productId) continue;
        const p = await tx.product.findUnique({ where: { id: item.productId }, select: { stock: true } });
        if (!p) continue;
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: Math.max(0, p.stock - item.quantity), soldCount: { increment: item.quantity } },
        });
      }
    }
    return tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'PAID',
        paidAt: new Date(),
        paymentReference: reference || order.paymentReference,
        status: order.status === 'PENDING' ? 'PROCESSING' : order.status,
        stockDeducted: true,
        history: { create: [{ status: 'PAID', note: note || 'Payment confirmed' }, { status: 'PROCESSING', note: 'Order is being prepared' }] },
      },
      include: ORDER_INCLUDE,
    });
  });
  if (updated) sendOrderConfirmation(updated);
  return updated;
}

export async function markOrderPaymentStatus(orderNumber, paymentStatus, note) {
  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order || order.paymentStatus === 'PAID') return null;
  return prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus, history: { create: { status: paymentStatus, note } } },
  });
}

// Puts stock back when a paid order is cancelled.
export async function restock(tx, order) {
  if (!order.stockDeducted) return;
  for (const item of order.items) {
    if (!item.productId) continue;
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity }, soldCount: { decrement: item.quantity } },
    });
  }
  await tx.order.update({ where: { id: order.id }, data: { stockDeducted: false } });
}

// Shape returned to customers (no admin notes).
export function publicOrder(o) {
  if (!o) return o;
  const { adminNotes, stockDeducted, userId, ...rest } = o;
  return rest;
}
