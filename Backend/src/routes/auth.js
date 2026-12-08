import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, validate, HttpError } from '../lib/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { config } from '../config.js';
import { sendVerificationCode, sendWelcomeEmail } from '../services/email.js';

const router = Router();

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Please try again in a few minutes.' } });

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(100)
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  password,
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role });

// ─── Email verification (6-digit one-time code) ────────────────────────────
const CODE_TTL_MIN = 10;
const RESEND_COOLDOWN_S = 60;
const MAX_ATTEMPTS = 5;

const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Please try again in a few minutes.' } });

// Codes are never stored in plain text: HMAC keyed with the server secret and bound to the user id.
const hashCode = (userId, code) => crypto.createHmac('sha256', config.jwt.secret).update(`${userId}:${code}`).digest('hex');

const secondsUntilResend = (user) =>
  user.verifyCodeSentAt ? Math.max(0, Math.ceil(RESEND_COOLDOWN_S - (Date.now() - user.verifyCodeSentAt.getTime()) / 1000)) : 0;

async function issueCode(user) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      verifyCodeHash: hashCode(user.id, code),
      verifyCodeExpires: new Date(Date.now() + CODE_TTL_MIN * 60 * 1000),
      verifyCodeSentAt: new Date(),
      verifyAttempts: 0,
    },
  });
  await sendVerificationCode(user, code, CODE_TTL_MIN);
}

const pendingResponse = (user, extra = {}) => ({
  needsVerification: true,
  email: user.email,
  message: `We sent a 6-digit code to ${user.email}.`,
  resendIn: RESEND_COOLDOWN_S,
  ...extra,
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, phone, password: pw } = req.body;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists?.emailVerified) throw new HttpError(409, 'An account with this email already exists.', { email: 'Already registered – try logging in.' });
    const passwordHash = await bcrypt.hash(pw, 12);
    // An unverified sign-up for this address was never claimed, so it is simply replaced with the new details.
    const user = exists
      ? await prisma.user.update({ where: { id: exists.id }, data: { name, phone: phone || null, passwordHash } })
      : await prisma.user.create({ data: { name, email, phone: phone || null, passwordHash, emailVerified: false } });
    const wait = secondsUntilResend(user);
    if (wait === 0) await issueCode(user);
    res.status(201).json(pendingResponse(user, wait ? { resendIn: wait } : {}));
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Incorrect email or password.');
    if (!user.emailVerified) {
      const wait = secondsUntilResend(user);
      if (wait === 0) await issueCode(user);
      const err = new HttpError(403, 'Please verify your email first. We sent you a 6-digit code.');
      err.reason = 'EMAIL_NOT_VERIFIED';
      throw err;
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/verify-email',
  verifyLimiter,
  validate(
    z.object({
      email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
      code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
    })
  ),
  asyncHandler(async (req, res) => {
    const { email, code } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    const invalid = () => new HttpError(400, 'That code is incorrect.', { code: 'Incorrect code.' });
    if (!user) throw invalid();
    if (user.emailVerified) throw new HttpError(400, 'This email is already verified. Please sign in.');
    if (!user.verifyCodeHash || !user.verifyCodeExpires || user.verifyCodeExpires < new Date()) {
      throw new HttpError(400, 'This code has expired. Request a new one.', { code: 'Code expired.' });
    }
    if (user.verifyAttempts >= MAX_ATTEMPTS) {
      throw new HttpError(429, 'Too many incorrect attempts. Request a new code.', { code: 'Request a new code.' });
    }
    const expected = Buffer.from(user.verifyCodeHash, 'hex');
    const given = Buffer.from(hashCode(user.id, code), 'hex');
    if (!crypto.timingSafeEqual(expected, given)) {
      await prisma.user.update({ where: { id: user.id }, data: { verifyAttempts: { increment: 1 } } });
      throw invalid();
    }
    const verified = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verifyCodeHash: null, verifyCodeExpires: null, verifyCodeSentAt: null, verifyAttempts: 0 },
    });
    // Link previous guest orders placed with the same (now proven) email.
    await prisma.order.updateMany({ where: { email, userId: null }, data: { userId: verified.id } });
    sendWelcomeEmail(verified).catch((e) => console.error('[email] welcome failed:', e.message));
    res.json({ token: signToken(verified), user: publicUser(verified) });
  })
);

router.post(
  '/resend-verification',
  verifyLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address.') })),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    // Same answer whether or not the address exists, so this can't be used to probe for accounts.
    if (!user || user.emailVerified) return res.json({ message: 'If that account needs verifying, a new code is on its way.', resendIn: RESEND_COOLDOWN_S });
    const wait = secondsUntilResend(user);
    if (wait > 0) throw new HttpError(429, `Please wait ${wait}s before requesting another code.`);
    await issueCode(user);
    res.json({ message: `A new code was sent to ${user.email}.`, resendIn: RESEND_COOLDOWN_S });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.put(
  '/me',
  requireAuth,
  validate(z.object({ name: z.string().trim().min(2).max(120), phone: z.string().trim().max(40).optional().or(z.literal('')) })),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({ where: { id: req.user.id }, data: { name: req.body.name, phone: req.body.phone || null } });
    res.json({ user: publicUser(user) });
  })
);

router.put(
  '/me/password',
  requireAuth,
  authLimiter,
  validate(z.object({ currentPassword: z.string().min(1, 'Enter your current password.'), newPassword: password })),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
      throw new HttpError(400, 'Current password is incorrect.', { currentPassword: 'Incorrect password.' });
    }
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) } });
    res.json({ message: 'Password updated.' });
  })
);

export default router;
