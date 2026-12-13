# Setup & deployment guide

Allow about 45 minutes the first time. You need: a computer with Node.js 18.18+ (or 20), a free Supabase account, a Vercel account, and the owner's mobile number.

## 1. Create the database (Supabase)

1. Sign up at supabase.com → **New project**. Choose the Mumbai (ap-south-1) region for speed in Kerala. Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, click **Run**.
3. Open `supabase/seed.sql`. The admin allowlist entry is set to `+919400954703`; change it if your admin username uses a different mobile number. Also update the `whatsapp_number` and `phone` settings. Paste the file into a new query and **Run**.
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
| `SESSION_SECRET` | run `openssl rand -base64 48` |
| `ADMIN_USERNAME` | admin mobile number, e.g. `9400954703` |
| `ADMIN_PASSWORD` | long, unique password for admin sign-in |

| `SHOP_WHATSAPP_NUMBER` | e.g. `919876543210` (also editable in Admin → Settings) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your real domain on Vercel |

## 3. Run it locally

```bash
npm install
npm run dev
```

- Shop: http://localhost:3000
- Admin: http://localhost:3000/admin/login. Use `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
- Customer signup does not require SMS or OTP verification.

## 4. Customer signup

Customer signup is paused from OTP verification. Customers enter a name and mobile number and continue without receiving SMS or WhatsApp OTP messages.

## 5. Deploy to Vercel

1. Put the project in a **private** GitHub repository (`.env.local` is git-ignored, never commit secrets).
2. On vercel.com → **Add New → Project** → import the repository. Framework: Next.js (auto-detected).
3. Under **Environment Variables** add every variable from `.env.example` with real values (`SMS_PROVIDER=msg91`, `NEXT_PUBLIC_SITE_URL=https://your-domain`).
4. Click **Deploy**.
5. Add your domain under **Settings → Domains** and follow the DNS instructions, then update `NEXT_PUBLIC_SITE_URL` and redeploy.

## 6. Go-live checklist

- [ ] Admin username's phone is in the allowlist, and password sign-in works at `/admin/login`
- [ ] Shop name, WhatsApp number, address, hours set in **Admin → Settings**
- [ ] Real products and photos added (delete or hide the sample products)
- [ ] Test order: log in as a customer → Buy Now → WhatsApp opens with the message → order appears in the dashboard
- [ ] Customer signup is tested with name and phone number
- [ ] **Wine:** licence conditions confirmed with the Excise Department. If online sale or delivery is not permitted, switch **Sell wines on the website** off in Settings
- [ ] Privacy: do not share the Supabase secret/service-role key or `.env.local`

## 7. How it works (short)

- **Login:** `/api/auth/send-otp` → SMS → `/api/auth/verify-otp` → signed session cookie. New numbers are registered automatically.
- **Buy Now:** `/api/orders` checks login, age gate, stock and price on the server, creates a **Pending** order, then returns a `wa.me` link with the pre-filled message.
- **Instant updates:** storefront pages are rendered on request, so product or settings changes in the dashboard show on the website immediately without redeploying.
- **Roles:** edit `lib/permissions.ts` to change what Staff can access.
- **Stock:** deducted when an order moves past Pending, returned if it is later cancelled.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Supabase env vars missing" | `.env.local` not filled in / not loaded. Restart `npm run dev` |
| OTP never arrives | Check provider keys, DLT template approval, and the number format. Look at the server logs |
| Can't open `/admin` | Check `ADMIN_USERNAME`/`ADMIN_PASSWORD` and ensure the username's phone is in `admin_allowlist` |
| Buy Now says ordering is unavailable | WhatsApp number is empty. Set it in Admin → Settings |
| Images won't upload | Confirm the `product-images` bucket exists and is public |
