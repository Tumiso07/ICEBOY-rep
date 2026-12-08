// Public site content: settings, newsletter, contact form.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, validate } from '../lib/http.js';
import { getAllSettings } from '../services/settings.js';
import { sendContactNotification } from '../services/email.js';
import { PROVINCES } from './orders.js';

const router = Router();
const formLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many submissions. Please try again later.' } });

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ settings: await getAllSettings(), provinces: PROVINCES });
  })
);

// Shop categories in admin-defined order, with how many visible products each has.
router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const [categories, groups] = await Promise.all([
      prisma.productCategory.findMany({ orderBy: [{ position: 'asc' }, { name: 'asc' }], select: { id: true, name: true, slug: true } }),
      prisma.product.groupBy({ by: ['categoryId', 'gender'], where: { isActive: true, categoryId: { not: null } }, _count: true }),
    ]);
    // Visible-product counts per category, overall and per Men/Women page (unisex counts for both),
    // so the storefront can hide tabs that would be empty.
    const counts = {};
    for (const g of groups) {
      const c = (counts[g.categoryId] ||= { all: 0, men: 0, women: 0 });
      c.all += g._count;
      if (g.gender !== 'WOMEN') c.men += g._count;
      if (g.gender !== 'MEN') c.women += g._count;
    }
    res.set('Cache-Control', 'no-cache');
    res.json({
      categories: categories.map((c) => {
        const n = counts[c.id] || { all: 0, men: 0, women: 0 };
        return { ...c, productCount: n.all, menCount: n.men, womenCount: n.women };
      }),
    });
  })
);

router.get(
  '/gallery',
  asyncHandler(async (_req, res) => {
    const posts = await prisma.galleryPost.findMany({
      where: { isActive: true },
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
      select: { id: true, imageUrl: true, linkUrl: true, handle: true },
    });
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ posts });
  })
);

router.post(
  '/newsletter',
  formLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address.') })),
  asyncHandler(async (req, res) => {
    await prisma.newsletterSubscriber.upsert({ where: { email: req.body.email }, update: {}, create: { email: req.body.email } });
    res.status(201).json({ message: "You're in. Watch your inbox for the next drop." });
  })
);

router.post(
  '/contact',
  formLimiter,
  validate(
    z.object({
      name: z.string().trim().min(2, 'Please enter your name.').max(120),
      email: z.string().trim().email('Enter a valid email address.'),
      subject: z.string().trim().max(200).optional().or(z.literal('')),
      message: z.string().trim().min(10, 'Your message should be at least 10 characters.').max(5000),
    })
  ),
  asyncHandler(async (req, res) => {
    const msg = await prisma.contactMessage.create({ data: { ...req.body, subject: req.body.subject || null } });
    sendContactNotification(msg);
    res.status(201).json({ message: 'Thanks! We will get back to you soon.' });
  })
);

export default router;
