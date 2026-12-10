// One-off: copy all data from the LOCAL MySQL database into the cloud database (TiDB).
//
//   SOURCE_DATABASE_URL = local DB   (e.g. mysql://ICEBOY:pass@localhost:3306/ICEBOY)
//   DATABASE_URL        = cloud DB   (TiDB)
//
// Run from Backend/:   node prisma/copy-local-to-cloud.js            (copy)
//                      node prisma/copy-local-to-cloud.js --dry-run  (only show what would be copied)
//
// WARNING: the cloud database's existing rows are deleted first, so it ends up an exact copy of local.
// Local images (/uploads/...) are uploaded to Cloudinary when CLOUDINARY_* is set in .env,
// because Render cannot serve files that only exist on this PC.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';

const DRY = process.argv.includes('--dry-run');
const SRC_URL = process.env.SOURCE_DATABASE_URL;
const DST_URL = process.env.DATABASE_URL;

if (!SRC_URL) throw new Error('Add SOURCE_DATABASE_URL (your local MySQL) to Backend/.env first.');
if (!DST_URL) throw new Error('DATABASE_URL (TiDB) is not set in Backend/.env.');
if (SRC_URL === DST_URL) throw new Error('SOURCE_DATABASE_URL and DATABASE_URL are the same database.');

const src = new PrismaClient({ datasources: { db: { url: SRC_URL } } });
const dst = new PrismaClient({ datasources: { db: { url: DST_URL } } });

const useCloudinary = !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
if (useCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}
const FOLDER = process.env.CLOUDINARY_FOLDER || 'iceboy';
const UPLOAD_ROOT = path.resolve('uploads');

// local "/uploads/x.png" -> { url, publicId } on Cloudinary (each file uploaded once)
const moved = new Map();
let missing = 0;
async function moveImage(url) {
  if (!url || !url.startsWith('/uploads/') || !useCloudinary || DRY) return null;
  if (moved.has(url)) return moved.get(url);
  const file = path.join(UPLOAD_ROOT, url.slice('/uploads/'.length));
  if (!fs.existsSync(file)) {
    console.warn(`  ! image file not found, keeping old link: ${url}`);
    missing++;
    moved.set(url, null);
    return null;
  }
  const res = await cloudinary.uploader.upload(file, {
    folder: FOLDER,
    resource_type: 'image',
    transformation: [{ width: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
  });
  const out = { url: res.secure_url, publicId: res.public_id };
  moved.set(url, out);
  console.log(`  ↑ ${url} -> ${out.url}`);
  return out;
}

// Rewrite any /uploads/... strings inside JSON settings (e.g. hero images).
async function rewriteJson(value) {
  if (typeof value === 'string') return (await moveImage(value))?.url ?? value;
  if (Array.isArray(value)) return Promise.all(value.map(rewriteJson));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = await rewriteJson(v);
    return out;
  }
  return value;
}

async function main() {
  console.log('Reading local database…');
  const data = {
    users: await src.user.findMany(),
    categories: await src.productCategory.findMany(),
    products: await src.product.findMany(),
    images: await src.productImage.findMany(),
    orders: await src.order.findMany(),
    orderItems: await src.orderItem.findMany(),
    history: await src.orderStatusHistory.findMany(),
    settings: await src.setting.findMany(),
    subscribers: await src.newsletterSubscriber.findMany(),
    messages: await src.contactMessage.findMany(),
    gallery: await src.galleryPost.findMany(),
  };
  for (const [k, rows] of Object.entries(data)) console.log(`  ${k.padEnd(12)} ${rows.length}`);

  const localImages = [...data.images.map((i) => i.url), ...data.gallery.map((g) => g.imageUrl)].filter((u) => u?.startsWith('/uploads/'));
  console.log(`  local image files referenced: ${new Set(localImages).size}`);
  if (localImages.length && !useCloudinary) {
    console.warn('\n  ! CLOUDINARY_* is not set: images will keep their /uploads/... links and will NOT show on Render.\n');
  }
  if (DRY) {
    console.log('\nDry run – nothing written.');
    return;
  }

  console.log('\nUploading images…');
  for (const img of data.images) {
    const m = await moveImage(img.url);
    if (m) Object.assign(img, m);
  }
  for (const g of data.gallery) {
    const m = await moveImage(g.imageUrl);
    if (m) Object.assign(g, { imageUrl: m.url, publicId: m.publicId });
  }
  for (const it of data.orderItems) {
    const m = await moveImage(it.image);
    if (m) it.image = m.url;
  }
  for (const s of data.settings) s.value = await rewriteJson(s.value);

  console.log('\nClearing cloud database…');
  await dst.orderStatusHistory.deleteMany();
  await dst.orderItem.deleteMany();
  await dst.order.deleteMany();
  await dst.productImage.deleteMany();
  await dst.product.deleteMany();
  await dst.productCategory.deleteMany();
  await dst.user.deleteMany();
  await dst.setting.deleteMany();
  await dst.newsletterSubscriber.deleteMany();
  await dst.contactMessage.deleteMany();
  await dst.galleryPost.deleteMany();

  console.log('Writing to cloud database…');
  const put = async (name, model, rows) => {
    if (rows.length) await model.createMany({ data: rows });
    console.log(`  ${name.padEnd(12)} ${rows.length}`);
  };
  await put('users', dst.user, data.users);
  await put('categories', dst.productCategory, data.categories);
  await put('products', dst.product, data.products);
  await put('images', dst.productImage, data.images);
  await put('orders', dst.order, data.orders);
  await put('orderItems', dst.orderItem, data.orderItems);
  await put('history', dst.orderStatusHistory, data.history);
  await put('settings', dst.setting, data.settings);
  await put('subscribers', dst.newsletterSubscriber, data.subscribers);
  await put('messages', dst.contactMessage, data.messages);
  await put('gallery', dst.galleryPost, data.gallery);

  console.log(`\nDone. ${moved.size - missing} image(s) moved to Cloudinary${missing ? `, ${missing} missing` : ''}.`);
}

main()
  .catch((e) => {
    console.error('\nFAILED:', e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await src.$disconnect();
    await dst.$disconnect();
  });
