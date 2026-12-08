# ICE BOY – REST API reference

Base URL: `{BACKEND}/api`. JSON in/out. Money values are **integers in cents (ZAR)**.
Auth: `Authorization: Bearer <JWT>` (from login/register). Errors: `{ message, errors?: { field: message } }`.

## Public
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | API + DB status |
| GET | `/settings` | Store content (contact, socials, home, about, shipping) + provinces |
| GET | `/products` | Query: `category` (TSHIRT, HAT, CAP, HEADWEAR), `search`, `sort` (newest, popular, price_asc, price_desc, name), `featured=true`, `newArrival=true`, `minPrice`, `maxPrice` (rand), `page`, `limit` |
| GET | `/products/:slug` | `{ product, related }` |
| POST | `/newsletter` | `{ email }` |
| POST | `/contact` | `{ name, email, subject?, message }` |

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | `{ name, email, phone?, password }` → `{ token, user }` (links past guest orders by email) |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }` (rate limited) |
| GET | `/auth/me` | Current user |
| PUT | `/auth/me` | `{ name, phone }` |
| PUT | `/auth/me/password` | `{ currentPassword, newPassword }` |

## Orders & payments
| Method | Path | Notes |
|---|---|---|
| POST | `/orders` | Guest or logged in. `{ fullName, email, phone, address, city, province, postalCode, deliveryMethod, items:[{productId, quantity, size?, color?}] }` → `{ order, accessToken, payment:{ action, fields } }`. Prices & totals computed server-side. |
| GET | `/orders/access/:token` | View order via signed link (PayFast return page) |
| POST | `/orders/access/:token/pay` | New PayFast form for an unpaid order |
| GET | `/orders/track?orderNumber=&email=` | Public tracking (both must match) |
| GET | `/orders/mine` | 🔒 customer order history |
| POST | `/payments/payfast/notify` | PayFast ITN (server-to-server, urlencoded) |
| POST | `/payments/simulate/:token` | Dev only (`ALLOW_PAYMENT_SIMULATION`, non-production) |

## Admin (🔒 role ADMIN)
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/stats?days=30` | Totals, low stock, recent orders, daily sales series, status counts, top products |
| POST | `/admin/uploads` | multipart `images[]` (≤8, ≤5 MB, jpg/png/webp/avif) → `[{ url, publicId }]` |
| GET | `/admin/products` | `search`, `category`, `lowStock=true` (includes hidden) |
| GET/POST | `/admin/products[/:id]` | Price fields in **rand** on input (e.g. `449.00`) |
| PUT | `/admin/products/:id` | Full update (images array replaces existing; removed images deleted from storage) |
| PATCH | `/admin/products/:id` | Quick update: `stock`, `isFeatured`, `isNewArrival`, `isActive` |
| DELETE | `/admin/products/:id` | |
| GET | `/admin/orders` | `status`, `paymentStatus`, `search`, `page` |
| GET | `/admin/orders/:id` | Order + customer's other orders |
| PATCH | `/admin/orders/:id` | `status`, `paymentStatus`, `courier`, `trackingNumber`, `adminNotes`, delivery fields, `note`, `notifyCustomer` |
| GET | `/admin/settings` | |
| PUT | `/admin/settings/:key` | key ∈ contact, socials, home, about, shipping |
| GET/PATCH/DELETE | `/admin/messages[/:id]` | Contact enquiries |
| GET | `/admin/subscribers` | Newsletter list |
