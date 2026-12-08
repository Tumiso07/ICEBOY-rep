# ICE BOY – Setup, Configuration & Go-Live Guide

## 1. Requirements
- Node.js 20+ (built with Node 24)
- MySQL 8+
- Optional: Cloudinary account, SMTP mailbox, PayFast merchant account

## 2. Local development

```bash
# Database (once) – see database/README.md
mysql -u root -p < database/init.sql

# Backend API  → http://localhost:5000
cd backend
cp .env.example .env          # fill in DATABASE_URL, JWT_SECRET, ADMIN_PASSWORD
npm install
npm run db:push
npm run db:seed
npm run dev

# Frontend store → http://localhost:5173
cd ../frontend
cp .env.example .env          # VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

Log in at `/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` → you're redirected to `/admin`.
**Change the admin password** after first login (Account → Profile).

### Testing payments locally
PayFast must reach your API's `/api/payments/payfast/notify` URL from the internet. Two options:

1. **Quick:** keep `ALLOW_PAYMENT_SIMULATION=true` – checkout shows a "Simulate successful payment (dev only)" button that runs the exact same "mark paid → deduct stock → send email" logic. It is automatically disabled when `NODE_ENV=production`.
2. **Real sandbox flow:** expose the API with a tunnel (`ngrok http 5000` or `cloudflared tunnel --url http://localhost:5000`), set `BACKEND_PUBLIC_URL` to the tunnel URL, and pay on the PayFast sandbox with the default test credentials in `.env.example`.

## 3. Environment variables

### backend/.env (secret – never commit, never expose)
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | Long random string used to sign login tokens (≥32 chars in production) |
| `FRONTEND_URL` | Store URL – used for CORS and PayFast return/cancel URLs (comma-separate multiple) |
| `BACKEND_PUBLIC_URL` | Public API URL – used for the PayFast notify (ITN) URL |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | First admin, created by `npm run db:seed` |
| `PAYFAST_MERCHANT_ID` / `PAYFAST_MERCHANT_KEY` / `PAYFAST_PASSPHRASE` | From PayFast dashboard → Settings → Developer settings |
| `PAYFAST_SANDBOX` | `true` for testing, `false` for live payments |
| `PAYFAST_VERIFY_IP` | Reject ITNs not coming from PayFast servers (keep `true`) |
| `ALLOW_PAYMENT_SIMULATION` | Dev-only "simulate payment" button |
| `CLOUDINARY_*` | Image hosting. Blank → images saved to `backend/uploads` (dev only) |
| `SMTP_*`, `MAIL_FROM`, `ADMIN_NOTIFY_EMAIL` | Order confirmation / status / contact emails. Blank → logged to console |

### frontend/.env (public)
| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the backend API |

Only public values go in the frontend. Merchant keys, passphrases, DB credentials and Cloudinary secrets live **only** in `backend/.env`.

## 4. How payment security works
1. The browser sends only product IDs, sizes, colours and quantities. **The server looks up prices, validates stock and calculates shipping and totals.**
2. The server builds the PayFast form and signs it (MD5 + passphrase). The browser just submits it.
3. PayFast sends an ITN to `/api/payments/payfast/notify`. The order is marked **PAID only if all checks pass**:
   - signature is valid (with passphrase)
   - request comes from a PayFast IP (`www`, `sandbox`, `w1w`, `w2w`.payfast.co.za)
   - merchant id matches
   - `amount_gross` equals the order total in our database
   - server-to-server confirmation with PayFast's `/eng/query/validate` returns `VALID`
4. Marking as paid is idempotent: stock is deducted exactly once, then the confirmation email is sent.
5. The customer return page polls the order status – it never trusts the redirect itself.

## 5. Going live checklist
- [ ] `NODE_ENV=production`, strong `JWT_SECRET`, new admin password
- [ ] PayFast live credentials, `PAYFAST_SANDBOX=false`, passphrase set in both PayFast dashboard and `.env`
- [ ] `FRONTEND_URL` and `BACKEND_PUBLIC_URL` set to the real HTTPS domains
- [ ] Cloudinary configured (local `uploads/` is not suitable for most hosts)
- [ ] SMTP configured and `ADMIN_NOTIFY_EMAIL` set
- [ ] Update contact details, WhatsApp number and social links in **Admin → Store settings**
- [ ] Replace sample products with real ICE BOY merchandise and photos (or hide them via the "Visible" toggle)
- [ ] Database backups scheduled

## 6. Deployment (example)
- **Frontend:** `npm run build` → deploy `frontend/dist` to Netlify / Vercel / Cloudflare Pages. Add an SPA fallback rewrite (`/* → /index.html`).
- **Backend:** any Node host (Render, Railway, a VPS with PM2). Run `npm ci && npx prisma migrate deploy && npm start`. Put it behind HTTPS (the app trusts one proxy hop for correct client IPs).
- **Database:** managed MySQL (e.g. PlanetScale-compatible, AWS RDS, DigitalOcean) or MySQL on the VPS.

## 7. Managing the store (owner guide)
| Task | Where |
|---|---|
| Add / edit / delete products, upload photos, set price, colours, sizes, stock | Admin → Products |
| Feature on homepage / mark as new arrival / hide | Toggles in Admin → Products |
| See sales, orders, low stock | Admin → Overview |
| Process an order: status, courier, tracking number, delivery address | Admin → Orders → open order |
| Mark a manual EFT payment as received | Order page → Payment status → Paid |
| Contact details, WhatsApp, socials | Admin → Store settings → Contact / Social media |
| Homepage hero image, announcement bar, brand intro | Admin → Store settings → Homepage |
| About page text and image | Admin → Store settings → About page |
| Delivery prices and free-delivery threshold | Admin → Store settings → Shipping |
| Contact form messages, newsletter export | Admin → Messages |

Best Sellers are ranked automatically by units sold.
