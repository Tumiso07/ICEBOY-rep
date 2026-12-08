import { API_URL } from './api';

// Prices are stored in cents.
const groups = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// "R1 234.00"
export const money = (cents) => {
  const [i, d] = (Math.abs(cents || 0) / 100).toFixed(2).split('.');
  return `${cents < 0 ? '-' : ''}R${groups(i)}.${d}`;
};

// "R1 234"
export const moneyShort = (cents) => `R${groups(String(Math.round((cents || 0) / 100)))}`;

// Relative image paths ("/uploads/..", "/static/..") are served by the API; Cloudinary URLs are absolute.
export const assetUrl = (url) => (!url ? '' : /^https?:\/\//.test(url) ? url : `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`);

export const productImage = (p, i = 0) => assetUrl(p?.images?.[i]?.url || p?.images?.[0]?.url);

export const date = (d) => new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (d) =>
  new Date(d).toLocaleString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const GENDER_LABEL = { MEN: 'Men', WOMEN: 'Women', UNISEX: 'Unisex' };

export const ORDER_STATUS = {
  PENDING: { label: 'Awaiting payment', cls: 'bg-amber-50 text-amber-700' },
  PROCESSING: { label: 'Processing', cls: 'bg-ice-50 text-ice' },
  SHIPPED: { label: 'Shipped', cls: 'bg-navy-50 text-navy' },
  DELIVERED: { label: 'Delivered', cls: 'bg-emerald-50 text-emerald-700' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
};
export const PAYMENT_STATUS = {
  PENDING: { label: 'Unpaid', cls: 'bg-amber-50 text-amber-700' },
  PAID: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700' },
  FAILED: { label: 'Failed', cls: 'bg-red-50 text-red-600' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
  REFUNDED: { label: 'Refunded', cls: 'bg-slate-100 text-slate-600' },
};
export const DELIVERY_LABEL = { STANDARD: 'Standard courier', EXPRESS: 'Express courier', COLLECT: 'Collect' };

export const whatsappLink = (number, text = '') =>
  number ? `https://wa.me/${String(number).replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}` : '';

// Mirrors the server calculation for display only – the server's total is authoritative.
export function shippingFor(shipping, method, subtotal) {
  if (!shipping) return 0;
  if (method === 'COLLECT') return shipping.collect?.price || 0;
  if (method === 'EXPRESS') return shipping.express?.price || 0;
  const t = Number(shipping.freeShippingThreshold || 0);
  return t > 0 && subtotal >= t ? 0 : shipping.standard?.price || 0;
}
