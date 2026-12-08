import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler, validate, HttpError } from '../lib/http.js';

const router = Router();

export const PRODUCT_INCLUDE = { images: { orderBy: { position: 'asc' } }, category: { select: { id: true, name: true, slug: true } } };

const listSchema = z.object({
  category: z.string().trim().max(100).optional(), // category slug
  gender: z.enum(['men', 'women']).optional(), // unisex items are included in both
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular', 'name']).default('newest'),
  featured: z.enum(['true']).optional(),
  newArrival: z.enum(['true']).optional(),
  minPrice: z.coerce.number().int().min(0).optional(), // rand
  maxPrice: z.coerce.number().int().min(0).optional(), // rand
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

const ORDER_BY = {
  newest: [{ createdAt: 'desc' }],
  price_asc: [{ price: 'asc' }],
  price_desc: [{ price: 'desc' }],
  popular: [{ soldCount: 'desc' }, { createdAt: 'desc' }],
  name: [{ name: 'asc' }],
};

router.get(
  '/',
  validate(listSchema, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.validQuery;
    const where = { isActive: true };
    if (q.category) where.category = { slug: q.category };
    if (q.gender) where.gender = { in: [q.gender.toUpperCase(), 'UNISEX'] };
    if (q.featured) where.isFeatured = true;
    if (q.newArrival) where.isNewArrival = true;
    if (q.search) where.OR = [{ name: { contains: q.search } }, { description: { contains: q.search } }];
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      where.price = {};
      if (q.minPrice !== undefined) where.price.gte = q.minPrice * 100;
      if (q.maxPrice !== undefined) where.price.lte = q.maxPrice * 100;
    }
    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy: ORDER_BY[q.sort],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
    ]);
    res.json({ products, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({ where: { slug: String(req.params.slug), isActive: true }, include: PRODUCT_INCLUDE });
    if (!product) throw new HttpError(404, 'Product not found.');
    const related = await prisma.product.findMany({
      where: { isActive: true, id: { not: product.id }, ...(product.categoryId ? { categoryId: product.categoryId } : {}) },
      include: PRODUCT_INCLUDE,
      orderBy: [{ soldCount: 'desc' }],
      take: 4,
    });
    res.json({ product, related });
  })
);

export default router;
