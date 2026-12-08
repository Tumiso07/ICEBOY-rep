# ICE BOY – Database

- **Engine:** MySQL 8+ (tested with MySQL 9.3)
- **ORM:** Prisma – the schema lives in [`backend/prisma/schema.prisma`](../Backend/prisma/schema.prisma) (single source of truth)
- **Seed data:** [`backend/prisma/seed.js`](../Backend/prisma/seed.js) – admin account, default settings, 13 sample products

## Setup

```bash
# 1. Create the database + user (once)
mysql -u root -p < database/init.sql

# 2. In backend/.env
DATABASE_URL="mysql://iceboy:change-this-password@localhost:3306/iceboy"

# 3. Create tables and seed
cd backend
npm run db:push      # creates/updates tables from schema.prisma
npm run db:seed      # admin user, settings, sample products
```

For production, prefer migrations: `npm run db:migrate` locally (creates `prisma/migrations`), then `npm run db:deploy` on the server.

## Tables

| Table | Purpose |
|---|---|
| `User` | Customers and admins (`role`: CUSTOMER / ADMIN). Passwords hashed with bcrypt. |
| `Product` | Catalogue. `price`/`compareAt` in **cents**. `colors` & `sizes` are JSON arrays. `soldCount` drives Best Sellers. |
| `ProductImage` | Ordered images per product (Cloudinary URL + public id, or local `/uploads/...`). |
| `Order` | Customer, delivery address, totals (cents), `status`, `paymentStatus`, PayFast reference, courier/tracking. |
| `OrderItem` | Snapshot of each line (name, price, image, size, colour) – survives product edits/deletion. |
| `OrderStatusHistory` | Timeline of status/payment changes and admin notes. |
| `Setting` | Admin-editable JSON content: `contact`, `socials`, `home`, `about`, `shipping`. |
| `NewsletterSubscriber` | Newsletter sign-ups. |
| `ContactMessage` | Contact-form enquiries. |

## Backups

```bash
mysqldump -u iceboy -p iceboy > iceboy-$(date +%F).sql
```
