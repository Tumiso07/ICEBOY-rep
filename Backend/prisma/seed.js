// Seeds the admin account, default settings and a realistic sample catalogue.
// Safe to re-run: existing products (matched by slug) and the admin password are NOT overwritten.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { teeSvg, capSvg, hatSvg } from './product-art.js';
import { DEFAULT_SETTINGS } from '../src/services/settings.js';

const prisma = new PrismaClient();
const ART_DIR = path.resolve('static', 'products');

const C = {
  white: { name: 'White', hex: '#FFFFFF' },
  navy: { name: 'Navy', hex: '#244783' },
  black: { name: 'Black', hex: '#15181D' },
  ice: { name: 'Ice Blue', hex: '#368DB4' },
  teal: { name: 'Teal', hex: '#398EAA' },
  sky: { name: 'Frost', hex: '#CFE3F1' },
  grey: { name: 'Heather Grey', hex: '#BFC5CC' },
  sand: { name: 'Sand', hex: '#D9CBB0' },
};
const TEE_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

const products = [
  { name: 'Essential Logo Tee', category: 'TSHIRT', price: 449, colors: [C.white, C.navy, C.black], art: ['tee', 'chest'], stock: 60, soldCount: 48, isFeatured: true,
    description: 'The everyday essential. 220gsm combed cotton with a soft hand-feel, ribbed crew neck and a tonal ICE BOY chest print. Regular fit — true to size.' },
  { name: 'Frost Wordmark Heavyweight Tee', category: 'TSHIRT', price: 549, colors: [C.ice, C.white, C.navy], art: ['tee', 'center'], stock: 40, soldCount: 31, isFeatured: true, isNewArrival: true,
    description: 'Heavyweight 260gsm cotton with a boxy, dropped-shoulder cut and our full ICE BOY wordmark across the chest. Built to hold its shape wash after wash.' },
  { name: 'Snowflake Graphic Tee', category: 'TSHIRT', price: 499, colors: [C.black, C.teal, C.white], art: ['tee', 'flake'], stock: 35, soldCount: 22, isNewArrival: true,
    description: 'An oversized snowflake graphic with "STAY FRESH" underneath. Screen-printed on 240gsm cotton for a crisp finish that lasts.' },
  { name: 'EST. 2024 Oversized Tee', category: 'TSHIRT', price: 599, compareAt: 699, colors: [C.grey, C.navy], art: ['tee', 'est'], stock: 4, soldCount: 39, isFeatured: true,
    description: 'A tribute to where it started. Oversized fit, 260gsm heavyweight jersey and a clean EST. 2024 chest print. Size down for a regular fit.' },
  { name: 'Cold Front Box Tee', category: 'TSHIRT', price: 529, colors: [C.teal, C.black], art: ['tee', 'center'], stock: 28, soldCount: 12, isNewArrival: true,
    description: 'Cropped boxy silhouette in our signature teal. Double-needle hems, side-seam construction and a garment-dyed finish for a lived-in feel.' },
  { name: 'Ice Boy Pocket Tee', category: 'TSHIRT', price: 429, colors: [C.white, C.sky], art: ['tee', 'chest'], stock: 50, soldCount: 9,
    description: 'Minimal, light and clean. 200gsm cotton with a subtle chest logo — the tee you reach for when it is hot out and you still want to look sharp.' },

  { name: 'Ice Bucket Hat', category: 'HAT', price: 399, colors: [C.navy, C.black, C.ice], art: ['hat', 'bucket'], stock: 30, soldCount: 27, isFeatured: true, isNewArrival: true,
    description: 'Cotton twill bucket hat with a stitched brim, embroidered ICE BOY logo and breathable eyelets. One size fits most.' },
  { name: 'Reversible Teal Bucket', category: 'HAT', price: 449, colors: [C.teal, C.white], art: ['hat', 'bucket'], stock: 3, soldCount: 14,
    description: 'Two looks in one. Teal twill on one side, clean white on the other, with tonal embroidery on both. One size fits most.' },
  { name: 'Frost Rib Beanie', category: 'HAT', price: 299, colors: [C.navy, C.black, C.ice], art: ['hat', 'beanie'], stock: 45, soldCount: 18,
    description: 'Chunky rib-knit beanie with a fold-over cuff and woven snowflake label. Warm, soft and made for Highveld winters.' },

  { name: 'Classic Dad Cap', category: 'CAP', price: 349, colors: [C.navy, C.white, C.black], art: ['cap', 'dad'], stock: 55, soldCount: 52, isFeatured: true,
    description: 'Unstructured six-panel cap in washed cotton, curved brim and adjustable metal-buckle strap. Embroidered ICE BOY wordmark on the front.' },
  { name: 'Snowflake Snapback', category: 'CAP', price: 429, colors: [C.black, C.navy], art: ['cap', 'snapback'], stock: 20, soldCount: 16, isNewArrival: true,
    description: 'Structured high-crown snapback with a flat brim and raised 3D-embroidered snowflake. Adjustable snap closure.' },
  { name: 'Teal Trucker Cap', category: 'CAP', price: 379, colors: [C.teal, C.navy], art: ['cap', 'trucker'], stock: 25, soldCount: 11,
    description: 'Foam-front trucker with breathable mesh side panels and a curved brim. Lightweight and made for long days in the sun.' },
  { name: 'EST. 2024 Six-Panel Cap', category: 'CAP', price: 369, colors: [C.ice, C.sand], art: ['cap', 'est'], stock: 32, soldCount: 7, isNewArrival: true,
    description: 'Low-profile six-panel cap in brushed cotton with "ICE BOY EST. 2024" embroidery. Adjustable strap closure.' },
];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const draw = { tee: teeSvg, cap: capSvg, hat: hatSvg };

async function main() {
  // Admin
  const email = (process.env.ADMIN_EMAIL || 'admin@iceboy.co.za').toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { email } });
  if (!existingAdmin) {
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw || pw.length < 8) throw new Error('Set ADMIN_PASSWORD (min 8 chars) in .env before seeding.');
    await prisma.user.create({ data: { email, name: process.env.ADMIN_NAME || 'ICE BOY Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(pw, 12) } });
    console.log(`✔ Admin created: ${email}`);
  } else if (existingAdmin.role !== 'ADMIN') {
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
    console.log(`✔ Existing user ${email} promoted to admin`);
  } else {
    console.log(`• Admin ${email} already exists`);
  }

  // Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
  console.log('✔ Default settings ready');

  // Products + generated mock-up images
  await fs.mkdir(ART_DIR, { recursive: true });
  let created = 0;
  const CAT = {};
  for (const [i, [key, name]] of [['TSHIRT', 'T-Shirts'], ['HAT', 'Hats'], ['CAP', 'Caps']].entries()) {
    const c = await prisma.productCategory.upsert({ where: { slug: slugify(name) }, update: {}, create: { name, slug: slugify(name), position: i } });
    CAT[key] = c.id;
  }
  for (const p of products) {
    const slug = slugify(p.name);
    const [kind, style] = p.art;
    const images = [];
    // (Re)generate mock-up files every run; DB rows are only created once.
    for (const [i, c] of p.colors.entries()) {
      const file = `${slug}-${slugify(c.name)}.svg`;
      await fs.writeFile(path.join(ART_DIR, file), draw[kind](c.hex, style));
      images.push({ url: `/static/products/${file}`, position: i });
    }
    if (await prisma.product.findUnique({ where: { slug } })) continue;
    await prisma.product.create({
      data: {
        name: p.name,
        slug,
        description: p.description,
        categoryId: CAT[p.category],
        price: p.price * 100,
        compareAt: p.compareAt ? p.compareAt * 100 : null,
        colors: p.colors,
        sizes: p.category === 'TSHIRT' ? TEE_SIZES : [],
        stock: p.stock,
        soldCount: p.soldCount,
        isFeatured: Boolean(p.isFeatured),
        isNewArrival: Boolean(p.isNewArrival),
        images: { create: images },
      },
    });
    created++;
  }
  console.log(`✔ ${created} sample products created (${products.length - created} already existed)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
