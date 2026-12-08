import { v2 as cloudinary } from 'cloudinary';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

export const UPLOAD_DIR = path.resolve('uploads');
const useCloudinary = Boolean(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);

if (useCloudinary) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
} else {
  console.log('[storage] Cloudinary not configured – product images will be stored in ./uploads (development only).');
}

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
export const ALLOWED_MIME = Object.keys(EXT);

// Returns { url, publicId }. Local URLs are relative ("/uploads/..."); the frontend prefixes the API origin.
export async function storeImage(file) {
  if (useCloudinary) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: config.cloudinary.folder, resource_type: 'image', transformation: [{ width: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }] },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(file.buffer);
    });
    return { url: result.secure_url, publicId: result.public_id };
  }
  const dir = path.join(UPLOAD_DIR, 'products');
  await fs.mkdir(dir, { recursive: true });
  const name = crypto.randomUUID() + EXT[file.mimetype];
  await fs.writeFile(path.join(dir, name), file.buffer);
  return { url: `/uploads/products/${name}`, publicId: `local:products/${name}` };
}

export async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local:')) {
      const rel = publicId.slice(6);
      const target = path.resolve(UPLOAD_DIR, rel);
      if (target.startsWith(UPLOAD_DIR + path.sep)) await fs.unlink(target);
    } else if (useCloudinary) {
      await cloudinary.uploader.destroy(publicId);
    }
  } catch (err) {
    console.warn('[storage] could not delete image', publicId, err.message);
  }
}
