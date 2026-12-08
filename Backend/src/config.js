import 'dotenv/config';

const bool = (v, d = false) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

const isProd = process.env.NODE_ENV === 'production';

if (!process.env.JWT_SECRET || (isProd && process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set (and at least 32 characters in production).');
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 5000),
  // FRONTEND_URL may list several origins (comma-separated) for CORS; the FIRST is the canonical store URL
  // used in PayFast return/cancel links and emails.
  corsOrigins: (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, ''),
  backendPublicUrl: (process.env.BACKEND_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, ''),
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  payfast: {
    merchantId: process.env.PAYFAST_MERCHANT_ID || '',
    merchantKey: process.env.PAYFAST_MERCHANT_KEY || '',
    passphrase: process.env.PAYFAST_PASSPHRASE || '',
    sandbox: bool(process.env.PAYFAST_SANDBOX, true),
    verifyIp: bool(process.env.PAYFAST_VERIFY_IP, true),
  },
  allowPaymentSimulation: !isProd && bool(process.env.ALLOW_PAYMENT_SIMULATION, false),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'iceboy/products',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'ICE BOY <no-reply@iceboy.co.za>',
    adminNotify: process.env.ADMIN_NOTIFY_EMAIL || '',
  },
};
