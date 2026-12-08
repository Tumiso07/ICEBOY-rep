import { prisma } from '../lib/prisma.js';

// Defaults used until the owner edits them in the admin dashboard.
// Everything here is PUBLIC (served to the storefront) – never store secrets in settings.
export const DEFAULT_SETTINGS = {
  contact: {
    email: 'hello@iceboy.co.za',
    phone: '+27 71 234 5678',
    whatsapp: '27712345678', // international format, digits only
    address: 'Johannesburg, Gauteng, South Africa',
    hours: 'Mon – Fri, 09:00 – 17:00',
  },
  socials: {
    instagram: 'https://instagram.com/iceboy',
    facebook: 'https://facebook.com/iceboy',
    tiktok: 'https://tiktok.com/@iceboy',
    x: '',
    youtube: '',
  },
  home: {
    heroImage: '',
    announcement: 'Free standard delivery on orders over R1 000',
    brandIntro:
      'ICE BOY is a South African clothing and lifestyle brand built on clean lines, cool tones and quiet confidence. Every piece is designed to keep you fresh — on the block, on the move, on your own terms.',
  },
  about: {
    headline: 'Cool by nature. Fresh by design.',
    intro:
      'ICE BOY started in 2024 with a simple idea: everyday streetwear that feels premium without trying too hard.',
    story:
      'What began as a handful of tees made for friends has grown into a brand for anyone who moves with calm confidence. We obsess over fit, fabric and finish so you can throw it on and go. Our palette borrows from ice and open sky — navy, ice blue, teal and clean white — because the freshest look is often the simplest one.',
    vision:
      'To build a homegrown streetwear label that stands next to the best in the world — designed in South Africa, worn everywhere.',
    values: [
      { title: 'Quality first', text: 'Heavyweight cotton, structured caps and finishes that last.' },
      { title: 'Stay different', text: 'Minimal designs with details you only notice up close.' },
      { title: 'Community', text: 'Made for the people who rep it — every drop is shaped by you.' },
    ],
    image: '',
  },
  shipping: {
    standard: { label: 'Standard courier', eta: '3 – 5 working days', price: 9900 },
    express: { label: 'Express courier', eta: '1 – 2 working days', price: 17900 },
    collect: { label: 'Collect (Johannesburg)', eta: 'Ready in 1 working day', price: 0, enabled: true },
    freeShippingThreshold: 100000, // cents – standard delivery free above this subtotal (0 disables)
  },
};

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

function merge(def, val) {
  if (Array.isArray(def) || typeof def !== 'object' || def === null) return val ?? def;
  const out = { ...def };
  if (val && typeof val === 'object') {
    for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
  }
  return out;
}

export async function getAllSettings() {
  const rows = await prisma.setting.findMany();
  const out = {};
  for (const key of SETTING_KEYS) {
    const row = rows.find((r) => r.key === key);
    out[key] = merge(DEFAULT_SETTINGS[key], row?.value);
  }
  return out;
}

export async function getSetting(key) {
  const row = await prisma.setting.findUnique({ where: { key } });
  return merge(DEFAULT_SETTINGS[key], row?.value);
}

export async function saveSetting(key, value) {
  const merged = merge(DEFAULT_SETTINGS[key], value);
  await prisma.setting.upsert({ where: { key }, update: { value: merged }, create: { key, value: merged } });
  return merged;
}

// Server-side shipping calculation – the client never decides what it pays.
export function calculateShipping(shipping, method, subtotal) {
  if (method === 'COLLECT') {
    if (shipping.collect?.enabled === false) return null;
    return shipping.collect.price;
  }
  if (method === 'EXPRESS') return shipping.express.price;
  if (method === 'STANDARD') {
    const t = Number(shipping.freeShippingThreshold || 0);
    return t > 0 && subtotal >= t ? 0 : shipping.standard.price;
  }
  return null;
}
