# Merry Cart

Next.js storefront for cakes, candles and wines. Customers place guest orders
without an account or OTP; orders are stored in Supabase and shared on WhatsApp.

The password-protected dashboard is at `/admin/login` when Supabase and admin
credentials are configured. Manage home-page grids under **Homepage grids**
in the dashboard; they are separate from the Supabase shop catalogue.
For a candle in **Homepage grids**, add its available colours, swatch colours,
original and offer prices, and optional colour-specific image URLs or site paths.
Each candle remains one card; leave colours empty for a single-price candle.
If a colour or its price changes, customers must remove any outdated cart
selection and add it again before checkout.
The WhatsApp destination is fixed in `lib/settings.ts`.

## Development

Configure `.env.local` using `.env.example`, then run:

```bash
npm install
npm run dev
```

Use `npm run build` for a production build and `npm run typecheck` for a
TypeScript check. See [setup](docs/SETUP.md) and the
[owner guide](docs/OWNER_GUIDE.md) for deployment and current limitations.

Do not expose Supabase secret keys. Wine orders require the configured age
confirmation and are subject to applicable licensing laws.
