// PayFast integration – https://developers.payfast.co.za/docs
// Security model:
//   1. The payment form fields + MD5 signature are generated on the SERVER (merchant key & passphrase never reach the browser).
//   2. An order is only marked PAID after an ITN (Instant Transaction Notification) passes ALL checks:
//      signature, source IP, amount match against our database, and server-to-server validation with PayFast.
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { config } from '../config.js';

const host = () => (config.payfast.sandbox ? 'sandbox.payfast.co.za' : 'www.payfast.co.za');
export const processUrl = () => `https://${host()}/eng/process`;

// PHP-style urlencode (what PayFast uses to build signatures): spaces → "+", uppercase hex.
const pfEncode = (value) =>
  encodeURIComponent(String(value).trim())
    .replace(/%20/g, '+')
    .replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

// Signature for the outgoing checkout form: non-empty fields in the documented order.
function signCheckout(fields) {
  let str = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    .map(([k, v]) => `${k}=${pfEncode(v)}`)
    .join('&');
  if (config.payfast.passphrase) str += `&passphrase=${pfEncode(config.payfast.passphrase)}`;
  return md5(str);
}

export function isConfigured() {
  return Boolean(config.payfast.merchantId && config.payfast.merchantKey);
}

// Builds the fields the browser auto-submits to PayFast. Field ORDER matters for the signature.
export function buildCheckout(order, accessToken) {
  const [first, ...rest] = order.fullName.trim().split(/\s+/);
  const cell = order.phone.replace(/\D/g, '').replace(/^27/, '0');
  const fields = {
    merchant_id: config.payfast.merchantId,
    merchant_key: config.payfast.merchantKey,
    return_url: `${config.frontendUrl}/order/confirmation/${accessToken}`,
    cancel_url: `${config.frontendUrl}/order/confirmation/${accessToken}?cancelled=1`,
    notify_url: `${config.backendPublicUrl}/api/payments/payfast/notify`,
    name_first: first.slice(0, 100),
    name_last: rest.join(' ').slice(0, 100),
    email_address: order.email,
    cell_number: /^0\d{9}$/.test(cell) ? cell : '',
    m_payment_id: order.orderNumber,
    amount: (order.total / 100).toFixed(2),
    item_name: `ICE BOY order ${order.orderNumber}`.slice(0, 100),
    item_description: order.items
      .map((i) => `${i.quantity}x ${i.name}`)
      .join(', ')
      .slice(0, 255),
  };
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => String(v).trim() !== ''));
  clean.signature = signCheckout(clean);
  return { action: processUrl(), method: 'POST', fields: clean };
}

// ── ITN verification ──────────────────────────────────────────────────────────

// Param string from the ITN body, in the order received, excluding "signature".
export function itnParamString(rawBody) {
  const pairs = [];
  for (const [k, v] of new URLSearchParams(rawBody)) {
    if (k === 'signature') continue;
    pairs.push(`${k}=${pfEncode(v)}`);
  }
  return pairs.join('&');
}

export function verifySignature(data, paramString) {
  let str = paramString;
  if (config.payfast.passphrase) str += `&passphrase=${pfEncode(config.payfast.passphrase)}`;
  const expected = md5(str);
  const given = String(data.signature || '');
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

const VALID_HOSTS = ['www.payfast.co.za', 'sandbox.payfast.co.za', 'w1w.payfast.co.za', 'w2w.payfast.co.za'];
let ipCache = { at: 0, ips: new Set() };

export async function verifySourceIp(ip) {
  if (!config.payfast.verifyIp) return true;
  const clean = String(ip || '').replace(/^::ffff:/, '');
  if (Date.now() - ipCache.at > 10 * 60 * 1000) {
    const ips = new Set();
    await Promise.all(
      VALID_HOSTS.map(async (h) => {
        try {
          (await dns.resolve4(h)).forEach((a) => ips.add(a));
        } catch {
          /* ignore */
        }
      })
    );
    ipCache = { at: Date.now(), ips };
  }
  return ipCache.ips.has(clean);
}

export const verifyAmount = (expectedCents, amountGross) => Math.abs(expectedCents / 100 - parseFloat(amountGross)) <= 0.01;

// Server-to-server confirmation: PayFast replies "VALID" if it really sent this ITN.
export async function verifyWithPayFast(paramString) {
  try {
    const res = await fetch(`https://${host()}/eng/query/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: paramString,
    });
    const text = (await res.text()).trim();
    return text === 'VALID';
  } catch (err) {
    console.error('[payfast] validate request failed', err.message);
    return false;
  }
}
