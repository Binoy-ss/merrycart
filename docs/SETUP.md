# Setup & deployment guide

Allow about 45 minutes the first time. You need: a computer with Node.js 22, a free Supabase account, a Vercel account, and the owner's mobile number.

## 1. Create the database (Supabase)

1. Sign up at supabase.com → **New project**. Choose the Mumbai (ap-south-1) region for speed in Kerala. Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, click **Run**.
3. Open `supabase/seed.sql`, update the `phone` setting, then paste it into a new query and **Run**. The configured admin username must also be present in `admin_allowlist` as an owner.
4. Go to **Project Settings → API Keys** and copy:
   - Project URL → `SUPABASE_URL`
   - A secret API key → `SUPABASE_SECRET_KEY` (**server-only; never share or put in the browser**)
   - If using the legacy API keys, `service_role` can instead be set as `SUPABASE_SERVICE_ROLE_KEY`.
5. Go to **Storage** and confirm two buckets exist: `product-images` (public) and `payment-proofs` (private). The schema creates them.

## 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Value |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | from step 1; legacy installs may use `SUPABASE_SERVICE_ROLE_KEY` |
| `SESSION_SECRET` | a unique random secret of at least 32 characters |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | admin mobile number and a long, unique password; server-only |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your real domain on Vercel |

## 3. Run it locally

```bash
npm install
npm run dev
```

- Shop: http://localhost:3000
- Customer login and order history are disabled. `/login` redirects to the shop.
- Admin sign-in: http://localhost:3000/admin/login. It requires working Supabase credentials, the configured username and password, and an allowlisted owner.
- The shop WhatsApp number is fixed to +91 97460 42397 in `lib/settings.ts`; older database and environment values do not override it.

## 4. Guest orders

Customers can order without creating an account or receiving an OTP. Checkout collects a name, mobile number, address, and delivery details. New orders are saved with no linked user account; existing database records are not changed.

## 5. Deploy to Vercel

1. Put the project in a **private** GitHub repository (`.env.local` is git-ignored, never commit secrets).
2. On vercel.com → **Add New → Project** → import the repository. Framework: Next.js (auto-detected).
3. Under **Environment Variables** add the store variables from `.env.example` with real values and set `NEXT_PUBLIC_SITE_URL=https://your-domain`.
4. Click **Deploy**.
5. Add your domain under **Settings → Domains** and follow the DNS instructions, then update `NEXT_PUBLIC_SITE_URL` and redeploy.

## 6. Go-live checklist

- [ ] Shop WhatsApp number and site URL are correct
- [ ] Real products and photos added (delete or hide the sample products)
- [ ] Test a guest order: enter details → the UPI app opens with the order amount, WhatsApp confirmation opens separately, and the order appears in Supabase `orders`
- [ ] **Wine:** confirm product composition and applicable food safety and licensing requirements. If online sale or delivery is not permitted, set `wine_enabled` to `false` in the Supabase `settings` table
- [ ] Privacy: do not share the Supabase secret/service-role key or `.env.local`

## 7. How it works (short)

- **Authentication:** the public shop supports guest orders. Admin access uses a password, a signed session and the database allowlist; sign-in attempts are limited across server instances.
- **Buy Now:** `/api/orders` checks product availability, stock and price on the server, creates a **Pending** guest order, then the browser opens UPI with the server-calculated amount and WhatsApp with the order details. The UPI payee ID is configured in `lib/upi.ts`.
- **Product updates:** the shop catalogue uses Supabase, but the home-page grids and their checkout prices are currently defined in `lib/menu.ts` and require a code change and redeployment.
- **Stock:** deducted when an order moves past Pending, returned if it is later cancelled.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Supabase env vars missing" | `.env.local` not filled in / not loaded. Restart `npm run dev` |
| Admin sign-in unavailable | Check Supabase credentials, `SESSION_SECRET` and admin credentials, then restart |
| Admin sign-in not authorized | Add the configured username, in E.164 format, to `admin_allowlist` as an owner |
| Buy Now fails | Check the Supabase configuration and server logs |
| Images won't upload | Confirm the `product-images` bucket exists and is public |
