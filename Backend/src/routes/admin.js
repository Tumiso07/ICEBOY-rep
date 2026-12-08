import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, validate, HttpError, slugify } from '../lib/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { storeImage, deleteImage, ALLOWED_MIME } from '../services/storage.js';
import { getAllSettings, saveSetting, SETTING_KEYS } from '../services/settings.js';
import { ORDER_INCLUDE, restock, markOrderPaid } from '../services/orders.js';
import { sendStatusUpdate } from '../services/email.js';
import { PRODUCT_INCLUDE } from './products.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));

export const LOW_STOCK = 5;

// ───────────── Dashboard ─────────────
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    const [paidAgg, totalOrders, productCount, lowStock, recentOrders, paidInRange, byStatus, topProducts, pendingCount] = await Promise.all([
      prisma.order.aggregate({ where: { paymentStatus: 'PAID' }, _sum: { total: true }, _count: true }),
      prisma.order.count(),
      prisma.product.count(),
      prisma.product.findMany({ where: { stock: { lte: LOW_STOCK } }, orderBy: { stock: 'asc' }, take: 10, include: { images: { take: 1, orderBy: { position: 'asc' } } } }),
      prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.order.findMany({ where: { paymentStatus: 'PAID', paidAt: { gte: since } }, select: { paidAt: true, total: true } }),
      prisma.order.groupBy({ by: ['status'], _count: true }),
      prisma.product.findMany({ orderBy: { soldCount: 'desc' }, take: 5, where: { soldCount: { gt: 0 } }, select: { id: true, name: true, soldCount: true, price: true } }),
      prisma.order.count({ where: { status: 'PROCESSING' } }),
    ]);

    const buckets = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      buckets[d.toISOString().slice(0, 10)] = { date: d.toISOString().slice(0, 10), revenue: 0, orders: 0 };
    }
    for (const o of paidInRange) {
      const k = new Date(o.paidAt).toISOString().slice(0, 10);
      if (buckets[k]) {
        buckets[k].revenue += o.total;
        buckets[k].orders += 1;
      }
    }
    const series = Object.values(buckets);

    res.json({
      totalSales: paidAgg._sum.total || 0,
      paidOrders: paidAgg._count,
      totalOrders,
      toFulfil: pendingCount,
      productCount,
      lowStockThreshold: LOW_STOCK,
      lowStock,
      recentOrders,
      salesSeries: series,
      rangeRevenue: series.reduce((s, d) => s + d.revenue, 0),
      rangeOrders: series.reduce((s, d) => s + d.orders, 0),
      ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      topProducts,
    });
  })
);

// ───────────── Image uploads ─────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_MIME.includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG, WEBP or AVIF images are allowed.')),
});

router.post(
  '/uploads',
  upload.array('images', 8),
  asyncHandler(async (req, res) => {
    if (!req.files?.length) throw new HttpError(400, 'No images received.');
    const images = await Promise.all(req.files.map(storeImage));
    res.status(201).json({ images });
  })
);

// ───────────── Products ─────────────
const productSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(160),
  slug: z.string().trim().max(160).optional().or(z.literal('')),
  description: z.string().trim().min(10, 'Add a description (at least 10 characters).').max(5000),
  price: z.coerce.number().positive('Price must be more than 0.').max(1000000),
  compareAt: z.coerce.number().min(0).max(1000000).optional().nullable(),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  gender: z.enum(['MEN', 'WOMEN', 'UNISEX']).default('UNISEX'),
  colors: z.array(z.object({ name: z.string().trim().min(1).max(40), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid colour') })).max(20),
  sizes: z.array(z.string().trim().min(1).max(20)).max(15),
  stock: z.coerce.number().int().min(0).max(100000),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isActive: z.boolean().default(true),
  images: z.array(z.object({ url: z.string().min(1).max(500), publicId: z.string().max(255).optional().nullable() })).max(12).default([]),
});

const toCents = (r) => (r === null || r === undefined || r === '' ? null : Math.round(Number(r) * 100));

async function uniqueSlug(base, excludeId) {
  const root = slugify(base) || 'product';
  let slug = root;
  for (let i = 2; ; i++) {
    const hit = await prisma.product.findUnique({ where: { slug } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${root}-${i}`;
  }
}

const productData = (b) => ({
  name: b.name,
  description: b.description,
  price: toCents(b.price),
  compareAt: b.compareAt ? toCents(b.compareAt) : null,
  categoryId: b.categoryId || null,
  gender: b.gender,
  colors: b.colors,
  sizes: b.sizes,
  stock: b.stock,
  isFeatured: b.isFeatured,
  isNewArrival: b.isNewArrival,
  isActive: b.isActive,
});

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.query.search) where.name = { contains: String(req.query.search) };
    if (req.query.category === 'none') where.categoryId = null;
    else if (Number(req.query.category) > 0) where.categoryId = Number(req.query.category);
    if (['MEN', 'WOMEN', 'UNISEX'].includes(req.query.gender)) where.gender = req.query.gender;
    if (req.query.lowStock === 'true') where.stock = { lte: LOW_STOCK };
    const products = await prisma.product.findMany({ where, include: PRODUCT_INCLUDE, orderBy: { createdAt: 'desc' } });
    res.json({ products });
  })
);

router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: Number(req.params.id) }, include: PRODUCT_INCLUDE });
    if (!product) throw new HttpError(404, 'Product not found.');
    res.json({ product });
  })
);

const assertCategory = async (id) => {
  if (id && !(await prisma.productCategory.findUnique({ where: { id } }))) throw new HttpError(400, 'That category no longer exists.', { categoryId: 'Pick a category.' });
};

router.post(
  '/products',
  validate(productSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    await assertCategory(b.categoryId);
    const product = await prisma.product.create({
      data: {
        ...productData(b),
        slug: await uniqueSlug(b.slug || b.name),
        images: { create: b.images.map((img, i) => ({ url: img.url, publicId: img.publicId || null, position: i })) },
      },
      include: PRODUCT_INCLUDE,
    });
    res.status(201).json({ product });
  })
);

router.put(
  '/products/:id',
  validate(productSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id }, include: { images: true } });
    if (!existing) throw new HttpError(404, 'Product not found.');
    const b = req.body;
    await assertCategory(b.categoryId);
    const keep = new Set(b.images.map((i) => i.url));
    const removed = existing.images.filter((i) => !keep.has(i.url));

    const product = await prisma.$transaction(async (tx) => {
      await tx.productImage.deleteMany({ where: { productId: id } });
      return tx.product.update({
        where: { id },
        data: {
          ...productData(b),
          slug: b.slug ? await uniqueSlug(b.slug, id) : existing.slug,
          images: { create: b.images.map((img, i) => ({ url: img.url, publicId: img.publicId || null, position: i })) },
        },
        include: PRODUCT_INCLUDE,
      });
    });
    removed.forEach((img) => deleteImage(img.publicId));
    res.json({ product });
  })
);

// Quick inline updates from the product table (stock, flags).
router.patch(
  '/products/:id',
  validate(productSchema.pick({ stock: true, isFeatured: true, isNewArrival: true, isActive: true }).partial()),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.update({ where: { id: Number(req.params.id) }, data: req.body, include: PRODUCT_INCLUDE });
    res.json({ product });
  })
);

router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id }, include: { images: true } });
    if (!existing) throw new HttpError(404, 'Product not found.');
    await prisma.product.delete({ where: { id } }); // order items keep a snapshot (name, price, image)
    existing.images.forEach((img) => deleteImage(img.publicId));
    res.json({ message: 'Product deleted.' });
  })
);

// ───────────── Categories ─────────────
const categorySchema = z.object({ name: z.string().trim().min(2, 'Enter a category name.').max(80) });

async function uniqueCategorySlug(name, excludeId) {
  const root = slugify(name) || 'category';
  let slug = root;
  for (let i = 2; ; i++) {
    const hit = await prisma.productCategory.findUnique({ where: { slug } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${root}-${i}`;
  }
}

const listCategories = async () =>
  (
    await prisma.productCategory.findMany({ orderBy: [{ position: 'asc' }, { name: 'asc' }], include: { _count: { select: { products: true } } } })
  ).map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));

router.get('/categories', asyncHandler(async (_req, res) => res.json({ categories: await listCategories() })));

router.post(
  '/categories',
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const name = req.body.name;
    const clash = await prisma.productCategory.findFirst({ where: { name } });
    if (clash) throw new HttpError(409, 'A category with this name already exists.', { name: 'Already exists.' });
    const last = await prisma.productCategory.aggregate({ _max: { position: true } });
    await prisma.productCategory.create({ data: { name, slug: await uniqueCategorySlug(name), position: (last._max.position ?? -1) + 1 } });
    res.status(201).json({ categories: await listCategories() });
  })
);

router.put(
  '/categories/:id',
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const clash = await prisma.productCategory.findFirst({ where: { name: req.body.name, id: { not: id } } });
    if (clash) throw new HttpError(409, 'A category with this name already exists.', { name: 'Already exists.' });
    await prisma.productCategory.update({ where: { id }, data: { name: req.body.name, slug: await uniqueCategorySlug(req.body.name, id) } });
    res.json({ categories: await listCategories() });
  })
);

// Saves a new display order: body { ids: [3, 1, 2] }.
router.put(
  '/categories-order',
  validate(z.object({ ids: z.array(z.number().int().positive()).max(200) })),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(req.body.ids.map((id, position) => prisma.productCategory.update({ where: { id }, data: { position } })));
    res.json({ categories: await listCategories() });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    // Products are kept; they simply become uncategorised (still visible under "All").
    await prisma.productCategory.delete({ where: { id: Number(req.params.id) } });
    res.json({ categories: await listCategories() });
  })
);

// ───────────── Gallery (social posts) ─────────────
const webUrl = z
  .string()
  .trim()
  .max(500)
  .url('Enter a full link starting with https://')
  .refine((u) => /^https?:\/\//i.test(u), 'The link must start with https://');

const gallerySchema = z.object({
  imageUrl: z.string().trim().min(1, 'Upload a picture.').max(500),
  publicId: z.string().max(255).optional().nullable(),
  linkUrl: webUrl,
  handle: z.string().trim().max(80).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

const listGallery = () => prisma.galleryPost.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'desc' }] });

router.get('/gallery', asyncHandler(async (_req, res) => res.json({ posts: await listGallery() })));

router.post(
  '/gallery',
  validate(gallerySchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    // New posts go first.
    await prisma.galleryPost.updateMany({ data: { position: { increment: 1 } } });
    await prisma.galleryPost.create({ data: { ...b, handle: b.handle || null, position: 0 } });
    res.status(201).json({ posts: await listGallery() });
  })
);

router.put(
  '/gallery/:id',
  validate(gallerySchema.partial()),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.galleryPost.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Post not found.');
    const data = { ...req.body };
    if ('handle' in data) data.handle = data.handle || null;
    await prisma.galleryPost.update({ where: { id }, data });
    if (data.imageUrl && data.imageUrl !== existing.imageUrl) deleteImage(existing.publicId);
    res.json({ posts: await listGallery() });
  })
);

router.put(
  '/gallery-order',
  validate(z.object({ ids: z.array(z.number().int().positive()).max(500) })),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(req.body.ids.map((id, position) => prisma.galleryPost.update({ where: { id }, data: { position } })));
    res.json({ posts: await listGallery() });
  })
);

router.delete(
  '/gallery/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.galleryPost.findUnique({ where: { id: Number(req.params.id) } });
    if (!existing) throw new HttpError(404, 'Post not found.');
    await prisma.galleryPost.delete({ where: { id: existing.id } });
    deleteImage(existing.publicId);
    res.json({ posts: await listGallery() });
  })
);

// ───────────── Orders ─────────────
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 20;
    const where = {};
    if (['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].includes(req.query.status)) where.status = req.query.status;
    if (['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'].includes(req.query.paymentStatus)) where.paymentStatus = req.query.paymentStatus;
    if (req.query.search) {
      const s = String(req.query.search).trim();
      where.OR = [{ orderNumber: { contains: s } }, { email: { contains: s } }, { fullName: { contains: s } }, { phone: { contains: s } }];
    }
    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { _count: { select: { items: true } } } }),
    ]);
    res.json({ orders, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: Number(req.params.id) },
      include: { ...ORDER_INCLUDE, user: { select: { id: true, name: true, email: true } } },
    });
    if (!order) throw new HttpError(404, 'Order not found.');
    const customerOrders = await prisma.order.findMany({
      where: { email: order.email, id: { not: order.id } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, orderNumber: true, total: true, status: true, paymentStatus: true, createdAt: true },
    });
    res.json({ order, customerOrders });
  })
);

const orderUpdateSchema = z.object({
  status: z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']).optional(),
  courier: z.string().trim().max(100).optional().nullable(),
  trackingNumber: z.string().trim().max(100).optional().nullable(),
  adminNotes: z.string().trim().max(5000).optional().nullable(),
  fullName: z.string().trim().min(3).max(120).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  address: z.string().trim().min(5).max(255).optional(),
  city: z.string().trim().min(2).max(120).optional(),
  province: z.string().trim().min(2).max(80).optional(),
  postalCode: z.string().trim().regex(/^\d{4}$/).optional(),
  deliveryMethod: z.enum(['STANDARD', 'EXPRESS', 'COLLECT']).optional(),
  note: z.string().trim().max(500).optional(),
  notifyCustomer: z.boolean().default(true),
});

router.patch(
  '/orders/:id',
  validate(orderUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { note, notifyCustomer, paymentStatus, ...fields } = req.body;
    const current = await prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!current) throw new HttpError(404, 'Order not found.');

    // Manual payment confirmation (e.g. EFT) goes through the same path as PayFast so stock is deducted once.
    if (paymentStatus === 'PAID' && current.paymentStatus !== 'PAID') {
      await markOrderPaid(current.orderNumber, { reference: current.paymentReference || 'MANUAL', note: note || 'Payment marked as received by admin' });
    }

    const order = await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findUnique({ where: { id }, include: { items: true } });
      const history = [];
      if (fields.status && fields.status !== fresh.status) {
        history.push({ status: fields.status, note: note || null });
        if (fields.status === 'CANCELLED') await restock(tx, fresh);
      } else if (note) {
        history.push({ status: 'NOTE', note });
      }
      const data = { ...fields };
      if (paymentStatus && paymentStatus !== 'PAID' && paymentStatus !== fresh.paymentStatus) {
        data.paymentStatus = paymentStatus;
        history.push({ status: paymentStatus, note: 'Payment status updated by admin' });
        if (paymentStatus === 'REFUNDED') await restock(tx, fresh);
      }
      return tx.order.update({ where: { id }, data: { ...data, history: { create: history } }, include: ORDER_INCLUDE });
    });

    if (notifyCustomer && fields.status && fields.status !== current.status) sendStatusUpdate(order);
    res.json({ order });
  })
);

// ───────────── Settings (contact details, socials, about page, shipping) ─────────────
router.get('/settings', asyncHandler(async (_req, res) => res.json({ settings: await getAllSettings() })));

router.put(
  '/settings/:key',
  asyncHandler(async (req, res) => {
    const key = req.params.key;
    if (!SETTING_KEYS.includes(key)) throw new HttpError(404, 'Unknown setting.');
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw new HttpError(400, 'Invalid settings payload.');
    if (key === 'shipping') {
      const cents = (v) => Math.max(0, Math.round(Number(v) || 0));
      for (const m of ['standard', 'express', 'collect']) if (req.body[m]) req.body[m].price = cents(req.body[m].price);
      req.body.freeShippingThreshold = cents(req.body.freeShippingThreshold);
    }
    if (key === 'contact' && req.body.whatsapp) req.body.whatsapp = String(req.body.whatsapp).replace(/\D/g, '');
    const value = await saveSetting(key, req.body);
    res.json({ key, value });
  })
);

// ───────────── Messages & subscribers ─────────────
router.get('/messages', asyncHandler(async (_req, res) => res.json({ messages: await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }) })));
router.patch('/messages/:id', asyncHandler(async (req, res) => res.json({ message: await prisma.contactMessage.update({ where: { id: Number(req.params.id) }, data: { isRead: Boolean(req.body?.isRead) } }) })));
router.delete('/messages/:id', asyncHandler(async (req, res) => { await prisma.contactMessage.delete({ where: { id: Number(req.params.id) } }); res.json({ ok: true }); }));
router.get('/subscribers', asyncHandler(async (_req, res) => res.json({ subscribers: await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' } }) })));

export default router;
