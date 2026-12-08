import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { formatZAR } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';

let transporter = null;
if (config.smtp.host) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function sendMail({ to, subject, html, replyTo }) {
  if (!to) return;
  if (!transporter) {
    console.log(`\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n(SMTP not configured – email not sent)\n`);
    return;
  }
  try {
    await transporter.sendMail({ from: config.smtp.from, to, subject, html, replyTo });
  } catch (err) {
    // Email failures must never break checkout or admin actions.
    console.error('[email] failed to send:', err.message);
  }
}

const layout = (title, body) => `
<div style="background:#F5F7FA;padding:32px 12px;font-family:Helvetica,Arial,sans-serif;color:#0f1b33">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
    <div style="padding:28px 32px;border-bottom:1px solid #e6eaf0;text-align:center">
      <div style="font-size:22px;font-weight:800;letter-spacing:4px;color:#244783">ICE <span style="color:#368DB4">❄</span> BOY</div>
      <div style="font-size:10px;letter-spacing:4px;color:#398EAA;margin-top:4px">EST. 2024</div>
    </div>
    <div style="padding:32px">
      <h1 style="font-size:20px;margin:0 0 16px;color:#244783">${esc(title)}</h1>
      ${body}
    </div>
    <div style="padding:20px 32px;background:#244783;color:#cfe3f1;font-size:12px;text-align:center">
      Stay Fresh. Stay Different.
    </div>
  </div>
</div>`;

function itemsTable(order) {
  const rows = order.items
    .map(
      (i) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #eef1f5">${esc(i.name)}<br>
          <span style="color:#6b7a90;font-size:12px">${[i.color, i.size].filter(Boolean).map(esc).join(' / ')} × ${i.quantity}</span></td>
        <td style="padding:8px 0;border-bottom:1px solid #eef1f5;text-align:right">${formatZAR(i.price * i.quantity)}</td>
      </tr>`
    )
    .join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
    <tr><td style="padding:6px 0;color:#6b7a90">Subtotal</td><td style="text-align:right">${formatZAR(order.subtotal)}</td></tr>
    <tr><td style="padding:6px 0;color:#6b7a90">Delivery</td><td style="text-align:right">${order.shippingCost ? formatZAR(order.shippingCost) : 'Free'}</td></tr>
    <tr><td style="padding:6px 0;font-weight:700">Total</td><td style="text-align:right;font-weight:700">${formatZAR(order.total)}</td></tr>
  </table>`;
}

export function sendOrderConfirmation(order) {
  const track = `${config.frontendUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
  const body = `
    <p>Hi ${esc(order.fullName.split(' ')[0])}, thanks for shopping with ICE BOY. Your payment was received and your order is being prepared.</p>
    <p style="font-size:14px;color:#6b7a90">Order <strong style="color:#244783">${esc(order.orderNumber)}</strong></p>
    ${itemsTable(order)}
    <p style="font-size:14px;margin-top:20px"><strong>Delivering to</strong><br>${esc(order.address)}, ${esc(order.city)}, ${esc(order.province)}, ${esc(order.postalCode)}</p>
    <p style="margin-top:24px"><a href="${track}" style="background:#244783;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px">Track your order</a></p>`;
  sendMail({ to: order.email, subject: `Order confirmed – ${order.orderNumber}`, html: layout('Your order is confirmed', body) });

  if (config.smtp.adminNotify) {
    sendMail({
      to: config.smtp.adminNotify,
      subject: `New paid order ${order.orderNumber} – ${formatZAR(order.total)}`,
      html: layout('New order received', `<p>${esc(order.fullName)} (${esc(order.email)}, ${esc(order.phone)})</p>${itemsTable(order)}`),
    });
  }
}

const STATUS_COPY = {
  PROCESSING: 'Your order is being packed.',
  SHIPPED: 'Your order is on its way.',
  DELIVERED: 'Your order has been delivered. Enjoy your new gear!',
  CANCELLED: 'Your order has been cancelled. If you have questions, just reply to this email.',
};

export function sendStatusUpdate(order) {
  if (!STATUS_COPY[order.status]) return;
  const track = `${config.frontendUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
  const tracking =
    order.trackingNumber || order.courier
      ? `<p style="font-size:14px"><strong>Courier:</strong> ${esc(order.courier || '—')}<br><strong>Tracking number:</strong> ${esc(order.trackingNumber || '—')}</p>`
      : '';
  const body = `<p>${STATUS_COPY[order.status]}</p>${tracking}
    <p style="margin-top:24px"><a href="${track}" style="background:#244783;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px">View order</a></p>`;
  sendMail({ to: order.email, subject: `Order ${order.orderNumber} – ${order.status.toLowerCase()}`, html: layout(`Order ${order.orderNumber}`, body) });
}

export function sendContactNotification(msg) {
  if (!config.smtp.adminNotify) return;
  sendMail({
    to: config.smtp.adminNotify,
    replyTo: msg.email,
    subject: `Website enquiry: ${msg.subject || 'New message'}`,
    html: layout('New contact message', `<p><strong>${esc(msg.name)}</strong> &lt;${esc(msg.email)}&gt;</p><p style="white-space:pre-wrap">${esc(msg.message)}</p>`),
  });
}

// ─── Account emails ─────────────────────────────────────────────────────────

const firstName = (name) => esc(String(name || '').trim().split(/\s+/)[0] || 'there');

// Table-based markup with inline styles: the only layout that renders reliably in Gmail, Outlook and Apple Mail.
const brandShell = ({ preheader, content }) => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#EEF2F7">
<span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;mso-hide:all">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F7">
  <tr><td align="center" style="padding:32px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Helvetica,Arial,sans-serif;color:#0f1b33">
      <tr><td align="center" style="padding:30px 32px 26px;border-bottom:1px solid #E6EAF0">
        <a href="${config.frontendUrl}" style="text-decoration:none">
          <div style="font-size:24px;font-weight:800;letter-spacing:5px;color:#244783">ICE <span style="color:#368DB4">&#10052;</span> BOY</div>
          <div style="font-size:10px;letter-spacing:5px;color:#398EAA;margin-top:6px">EST. 2024</div>
        </a>
      </td></tr>
      ${content}
      <tr><td align="center" style="padding:26px 32px;background:#244783">
        <div style="font-size:12px;letter-spacing:3px;color:#ffffff;text-transform:uppercase">Stay Fresh. Stay Different.</div>
        <div style="font-size:12px;color:#A9C6DF;margin-top:10px">
          <a href="${config.frontendUrl}/shop" style="color:#A9C6DF;text-decoration:none">Shop</a> &nbsp;·&nbsp;
          <a href="${config.frontendUrl}/about" style="color:#A9C6DF;text-decoration:none">About</a> &nbsp;·&nbsp;
          <a href="${config.frontendUrl}/contact" style="color:#A9C6DF;text-decoration:none">Contact</a>
        </div>
      </td></tr>
    </table>
    <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#8A97AB;margin-top:18px">You received this email because an ICE BOY account was created with this address.</div>
  </td></tr>
</table>
</body></html>`;

const button = (href, label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>
    <td style="border-radius:999px;background:#244783">
      <a href="${href}" style="display:inline-block;padding:15px 36px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:999px">${label}</a>
    </td>
  </tr></table>`;

/** Sends the 6-digit sign-up code. Awaited by the caller so the API only reports success after handing it off. */
export async function sendVerificationCode(user, code, minutes) {
  if (!transporter && !config.isProd) console.log(`[email:dev] Verification code for ${user.email}: ${code}`);
  const digits = code
    .split('')
    .map((d) => `<td style="width:46px;height:58px;border:1px solid #D5DEEA;border-radius:10px;background:#F5F8FC;font-size:28px;font-weight:700;color:#244783;text-align:center;font-family:'Courier New',monospace">${d}</td><td style="width:8px"></td>`)
    .join('');
  const content = `
    <tr><td style="padding:40px 36px 8px;text-align:center">
      <div style="font-size:11px;letter-spacing:4px;color:#398EAA;text-transform:uppercase">Verify your email</div>
      <h1 style="margin:14px 0 0;font-size:24px;font-weight:700;color:#0f1b33">Almost there, ${firstName(user.name)}.</h1>
      <p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#4A5873">Enter this code on the ICE BOY website to confirm your email and activate your account.</p>
    </td></tr>
    <tr><td align="center" style="padding:28px 24px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table>
    </td></tr>
    <tr><td style="padding:18px 36px 40px;text-align:center">
      <p style="margin:0;font-size:13px;color:#6B7A90">This code expires in <strong>${minutes} minutes</strong>.</p>
      <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8A97AB">If you didn't create an ICE BOY account, you can safely ignore this email. Never share this code with anyone.</p>
    </td></tr>`;
  await sendMail({
    to: user.email,
    subject: `${code} is your ICE BOY verification code`,
    html: brandShell({ preheader: `Your ICE BOY verification code is ${code}`, content }),
  });
}

export async function sendWelcomeEmail(user) {
  const cats = await prisma.productCategory.findMany({ orderBy: [{ position: 'asc' }, { name: 'asc' }], take: 3 }).catch(() => []);
  const shop = `${config.frontendUrl}/shop`;
  const tile = (label, path, tagline) => `
    <td width="33%" valign="top" style="padding:0 6px">
      <a href="${config.frontendUrl}${path}" style="display:block;text-decoration:none;background:#F5F8FC;border:1px solid #E1E8F1;border-radius:10px;padding:20px 10px;text-align:center">
        <div style="font-size:13px;font-weight:700;letter-spacing:2px;color:#244783;text-transform:uppercase">${label}</div>
        <div style="font-size:12px;color:#6B7A90;margin-top:6px">${tagline}</div>
        <div style="font-size:11px;letter-spacing:2px;color:#368DB4;margin-top:12px;text-transform:uppercase">Discover &rarr;</div>
      </a>
    </td>`;
  const perk = (title, text) => `
    <tr><td style="padding:0 0 14px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td valign="top" style="width:26px;font-size:14px;color:#368DB4">&#10052;</td>
        <td style="font-size:14px;line-height:1.55;color:#4A5873"><strong style="color:#0f1b33">${title}</strong> — ${text}</td>
      </tr></table>
    </td></tr>`;
  const content = `
    <tr><td align="center" style="padding:52px 36px 46px;background:#244783;background-image:linear-gradient(160deg,#1B3766 0%,#244783 55%,#368DB4 100%)">
      <div style="font-size:11px;letter-spacing:5px;color:#A9D3E8;text-transform:uppercase">Welcome to the family</div>
      <h1 style="margin:16px 0 0;font-size:32px;line-height:1.2;font-weight:700;color:#ffffff;letter-spacing:1px">A Different Kind of Cool.</h1>
      <p style="margin:16px auto 0;max-width:420px;font-size:15px;line-height:1.6;color:#D6E6F3">Hi ${firstName(user.name)}, your email is verified and your ICE BOY account is ready.</p>
    </td></tr>
    <tr><td style="padding:40px 36px 10px;text-align:center">
      <p style="margin:0 0 28px;font-size:15px;line-height:1.7;color:#4A5873">Fresh drops, clean fits and everyday essentials, made for standing out. Start exploring the collection and find your next favourite piece.</p>
      ${button(shop, 'Browse the catalogue')}
    </td></tr>
    <tr><td style="padding:40px 30px 8px">
      <div style="text-align:center;font-size:11px;letter-spacing:4px;color:#398EAA;text-transform:uppercase;margin-bottom:16px">Explore</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        ${tile('Men', '/men', 'Shop his fits')}
        ${tile('Women', '/women', 'Shop her fits')}
        ${tile('Gallery', '/gallery', 'As worn by you')}
      </tr></table>
      ${cats.length ? `<p style="margin:18px 0 0;text-align:center;font-size:12px;color:#6B7A90">${cats.map((c) => `<a href="${config.frontendUrl}/shop/${encodeURIComponent(c.slug)}" style="color:#244783;text-decoration:none;letter-spacing:1px">${esc(c.name)}</a>`).join(' &nbsp;·&nbsp; ')}</p>` : ''}
    </td></tr>
    <tr><td style="padding:36px 40px 12px">
      <div style="border-top:1px solid #E6EAF0;padding-top:30px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${perk('Faster checkout', 'your details are saved for next time.')}
          ${perk('Order history', 'see every order and its status in one place.')}
          ${perk('Live tracking', 'follow your delivery right to your door.')}
        </table>
      </div>
    </td></tr>
    <tr><td style="padding:16px 36px 44px;text-align:center">
      <a href="${config.frontendUrl}/account" style="font-size:13px;color:#244783;text-decoration:underline">Go to my account</a>
    </td></tr>`;
  sendMail({
    to: user.email,
    subject: `Welcome to ICE BOY, ${String(user.name || '').trim().split(/\s+/)[0] || 'friend'}`,
    html: brandShell({ preheader: 'Your account is ready. Explore the latest ICE BOY collection.', content }),
  });
}
