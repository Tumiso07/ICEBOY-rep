import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { config } from './config.js';
import { prisma } from './lib/prisma.js';
import { HttpError } from './lib/http.js';
import { UPLOAD_DIR } from './services/storage.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';

const app = express();

// Needed so req.ip is the real client IP behind a reverse proxy (PayFast IP check).
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
);
app.use(morgan(config.isProd ? 'combined' : 'dev'));

// PayFast ITN needs the raw urlencoded body – mount before JSON parsing.
app.use('/api/payments', paymentRoutes);
app.use(express.json({ limit: '1mb' }));

// Locally stored uploads (only used when Cloudinary isn't configured) + seed images.
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }));
app.use('/static', express.static(path.resolve('static'), { maxAge: '7d', index: false }));

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: 'up' });
  } catch {
    res.status(503).json({ ok: false, db: 'down' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint not found.')));

// Central error handler – never leaks stack traces in production.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') err = new HttpError(400, 'Each image must be 5 MB or smaller.');
  if (err.code === 'P2025') err = new HttpError(404, 'Record not found.');
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message,
    ...(err.details ? { errors: err.details } : {}),
    ...(err.reason ? { reason: err.reason } : {}),
    ...(!config.isProd && status >= 500 ? { debug: err.message } : {}),
  });
});

app.listen(config.port, () => {
  console.log(`ICE BOY API running on http://localhost:${config.port}`);
});
