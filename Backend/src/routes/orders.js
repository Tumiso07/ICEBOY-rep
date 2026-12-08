import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, validate, HttpError } from '../lib/http.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { createOrder, orderAccessToken, readOrderAccessToken, publicOrder, ORDER_INCLUDE } from '../services/orders.js';
import * as payfast from '../services/payfast.js';
import { config } from '../config.js';

const router = Router();

export const PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
];

const checkoutSchema = z.object({
  fullName: z.string().trim().min(3, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z
    .string()
    .transform((s) => s.replace(/[\s()-]/g, ''))
    .pipe(z.string().regex(/^(\+27|0)[1-9]\d{8}$/, 'Enter a valid South African number, e.g. 071 234 5678.')),
  address: z.string().trim().min(5, 'Please enter your street address.').max(255),
  city: z.string().trim().min(2, 'Please enter your city or town.').max(120),
  province: z.enum(PROVINCES, { errorMap: () => ({ message: 'Choose a province.' }) }),
  postalCode: z.string().trim().regex(/^\d{4}$/, 'Postal code must be 4 digits.'),
  deliveryMethod: z.enum(['STANDARD', 'EXPRESS', 'COLLECT'], { errorMap: () => ({ message: 'Choose a delivery method.' }) }),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
        size: z.string().max(20).optional().nullable(),
        color: z.string().max(40).optional().nullable(),
      })
    )
    .min(1, 'Your cart is empty.')
    .max(50),
});

const paymentPayload = (order, token) => ({
  provider: 'payfast',
  ...(payfast.isConfigured() ? payfast.buildCheckout(order, token) : { action: null }),
  simulationAvailable: config.allowPaymentSimulation,
});

const checkoutLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

// Create order (guest or logged-in) and return PayFast form data.
router.post(
  '/',
  checkoutLimiter,
  optionalAuth,
  validate(checkoutSchema),
  asyncHandler(async (req, res) => {
    const order = await createOrder(req.body, req.user?.id);
    const token = orderAccessToken(order.orderNumber);
    res.status(201).json({ order: publicOrder(order), accessToken: token, payment: paymentPayload(order, token) });
  })
);

// Guest/customer order view via signed link (PayFast return page).
router.get(
  '/access/:token',
  asyncHandler(async (req, res) => {
    const orderNumber = readOrderAccessToken(req.params.token);
    const order = await prisma.order.findUnique({ where: { orderNumber }, include: ORDER_INCLUDE });
    if (!order) throw new HttpError(404, 'Order not found.');
    res.json({ order: publicOrder(order), simulationAvailable: config.allowPaymentSimulation });
  })
);

// Retry payment for an unpaid order.
router.post(
  '/access/:token/pay',
  asyncHandler(async (req, res) => {
    const orderNumber = readOrderAccessToken(req.params.token);
    const order = await prisma.order.findUnique({ where: { orderNumber }, include: ORDER_INCLUDE });
    if (!order) throw new HttpError(404, 'Order not found.');
    if (order.paymentStatus === 'PAID') throw new HttpError(400, 'This order has already been paid.');
    if (order.status === 'CANCELLED') throw new HttpError(400, 'This order was cancelled.');
    res.json({ payment: paymentPayload(order, req.params.token) });
  })
);

// Public order tracking: order number + email must both match.
router.get(
  '/track',
  rateLimit({ windowMs: 10 * 60 * 1000, limit: 40 }),
  validate(z.object({ orderNumber: z.string().trim().min(4).max(32), email: z.string().trim().email() }), 'query'),
  asyncHandler(async (req, res) => {
    const { orderNumber, email } = req.validQuery;
    const order = await prisma.order.findUnique({ where: { orderNumber: orderNumber.toUpperCase() }, include: ORDER_INCLUDE });
    if (!order || order.email.toLowerCase() !== email.toLowerCase()) {
      throw new HttpError(404, "We couldn't find an order with those details.");
    }
    res.json({ order: publicOrder(order) });
  })
);

// Registered customers' order history.
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { OR: [{ userId: req.user.id }, { email: req.user.email }] },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders: orders.map((o) => ({ ...publicOrder(o), accessToken: o.paymentStatus === 'PAID' ? undefined : orderAccessToken(o.orderNumber) })) });
  })
);

export default router;
