# Crumb, Wick & Vine: Cakes, Candles & Wines online store

A mobile-first store for a Kerala shop selling **cakes, candles and wines**.
Customers browse, sign up with their phone number, tap **Buy Now**, and a **WhatsApp chat** opens with the order pre-filled.
The owner runs everything from an **admin dashboard** at `/admin`.

> Replace the placeholder shop name, phone number and address in **Admin → Settings** (or `supabase/seed.sql`).

## Tech stack (and why)

| Part | Choice | Why |
|---|---|---|
| Frontend | Next.js 14 (App Router) + React + Tailwind CSS | Fast, SEO-friendly, one codebase for shop + dashboard |
| Database + files | **Supabase** (PostgreSQL + Storage) | Relational data suits orders, payments and reports. Built-in image storage with a private bucket for payment proofs. Generous free tier |
| OTP login | Custom OTP + **MSG91** (SMS) | MSG91 is the cheapest, simplest SMS route for India. Own OTP logic lets us hash codes, rate-limit and use a plain httpOnly session cookie. Twilio is also supported |
| Hosting | Vercel | One-click deploys from Git |

Why not Firebase? Orders, payments, filters and CSV exports are table-shaped, which SQL does far more simply than Firestore.

## Folder structure

```
app/
  (shop)/                 customer site: home, shop, product/[slug], login, my-orders, about
  admin/
    login/                admin username+password login
    (panel)/              dashboard, orders, payments, products, categories, customers, settings
  api/
    auth/{send-otp,verify-otp,logout}
    orders  profile  age-verify  admin/upload
components/               Header, Footer, ProductCard, BuyPanel, AgeGate, OtpLogin, admin/*
lib/                      session (JWT cookie), otp, auth + roles, permissions, catalog, orders query, csv
supabase/schema.sql       tables, indexes, row-level security, storage buckets
supabase/seed.sql         sample categories, products, settings, first admin
docs/SETUP.md             step-by-step setup + deployment
docs/OWNER_GUIDE.md       day-to-day guide for the shop owner
middleware.ts             first gate for /admin (real checks happen server-side)
```

## Quick start

```bash
npm install
cp .env.example .env.local     # fill in the values, see docs/SETUP.md
npm run dev                    # http://localhost:3000
```

Full instructions (Supabase, SMS provider, deployment): **[docs/SETUP.md](docs/SETUP.md)**.
Owner instructions: **[docs/OWNER_GUIDE.md](docs/OWNER_GUIDE.md)**.

## Admin login

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env.local` and in the deployment environment. The username must match a phone number in `admin_allowlist`. Use a long, unique password for production.

## Security notes

- OTPs are stored only as salted HMAC hashes, expire in 5 minutes, allow 5 attempts, and are single-use.
- OTP sending is limited per phone (1 + 3 resends per hour), per IP (10 per hour) and a 30-second cooldown.
- Sessions are signed JWTs in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie.
- All data access happens on the server with the service-role key. Row-level security is enabled on every table so the public anon key can read **only** the product catalogue.
- Roles (Owner / Staff) are checked on the server for every admin page, action and download, using the live admin allowlist.
- Prices are always recalculated on the server when an order is created.
- Wine: age check (23+) before wine is shown or ordered (checked again on the server at order time), and an on/off switch in Settings.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / run |
| `npm run typecheck` | TypeScript check |
