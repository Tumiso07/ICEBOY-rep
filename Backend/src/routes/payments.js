import express, { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { config } from '../config.js';
import * as payfast from '../services/payfast.js';
import { markOrderPaid, markOrderPaymentStatus, readOrderAccessToken } from '../services/orders.js';

const router = Router();

/**
 * PayFast ITN endpoint. PayFast POSTs here server-to-server after every payment.
 * We always answer 200 quickly (PayFast retries otherwise) and only change the order
 * after every security check passes.
 */
router.post(
  '/payfast/notify',
  express.text({ type: 'application/x-www-form-urlencoded', limit: '20kb' }),
  async (req, res) => {
    res.sendStatus(200);
    const raw = typeof req.body === 'string' ? req.body : '';
    const data = Object.fromEntries(new URLSearchParams(raw));
    const tag = `[payfast:itn ${data.m_payment_id || '?'}]`;
    try {
      const paramString = payfast.itnParamString(raw);
      if (!payfast.verifySignature(data, paramString)) return console.warn(tag, 'invalid signature');
      if (!(await payfast.verifySourceIp(req.ip))) return console.warn(tag, 'request not from a PayFast IP:', req.ip);
      if (data.merchant_id !== config.payfast.merchantId) return console.warn(tag, 'merchant id mismatch');

      const order = await prisma.order.findUnique({ where: { orderNumber: String(data.m_payment_id || '') } });
      if (!order) return console.warn(tag, 'unknown order');
      if (!payfast.verifyAmount(order.total, data.amount_gross)) return console.warn(tag, 'amount mismatch', data.amount_gross, order.total);
      if (!(await payfast.verifyWithPayFast(paramString))) return console.warn(tag, 'PayFast server validation failed');

      switch (data.payment_status) {
        case 'COMPLETE':
          await markOrderPaid(order.orderNumber, { reference: data.pf_payment_id, note: `PayFast payment ${data.pf_payment_id}` });
          console.log(tag, 'payment COMPLETE');
          break;
        case 'CANCELLED':
          await markOrderPaymentStatus(order.orderNumber, 'CANCELLED', 'Payment cancelled at PayFast');
          break;
        case 'FAILED':
          await markOrderPaymentStatus(order.orderNumber, 'FAILED', 'Payment failed at PayFast');
          break;
        default:
          console.log(tag, 'unhandled status', data.payment_status);
      }
    } catch (err) {
      console.error(tag, 'error processing ITN', err);
    }
  }
);

/**
 * DEVELOPMENT ONLY – marks an order as paid without PayFast, so the full flow can be tested
 * locally where PayFast cannot reach the ITN URL. Disabled when NODE_ENV=production.
 */
router.post(
  '/simulate/:token',
  asyncHandler(async (req, res) => {
    if (!config.allowPaymentSimulation) throw new HttpError(404, 'Not found.');
    const orderNumber = readOrderAccessToken(req.params.token);
    await markOrderPaid(orderNumber, { reference: 'SIMULATED', note: 'Simulated payment (development)' });
    res.json({ ok: true });
  })
);

export default router;
