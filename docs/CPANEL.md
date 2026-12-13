# Hosting on cPanel

The site is a Next.js app, so it needs a **Node.js app** in cPanel. A plain upload to `public_html` will not work.

## 0. What your hosting plan needs

- cPanel → **Software → Setup Node.js App**. If you can't find it, ask your host to enable "Node.js Selector" (CloudLinux / Passenger).
- **Node.js 18.17 or newer** (choose 20.x if offered).
- **SSL** for your domain: cPanel → **SSL/TLS Status → Run AutoSSL**. The site forces HTTPS through its HSTS header.

## 1. Build the package on your PC

1. In `.env.local`, set your real domain, because it is built into the site:
   `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
2. In the project folder, run:
   ```
   npm install
   npm run pack:cpanel
   ```
3. This creates **`deploy.zip`** (about 13 MB). It contains no secrets, no `.env` files.

## 2. Create the Node.js app in cPanel

**Setup Node.js App → Create Application:**

| Field | Value |
|---|---|
| Node.js version | 20.x (18.17+ minimum) |
| Application mode | Production |
| Application root | `merrycart` (a folder in your home directory, **not** inside `public_html`) |
| Application URL | your domain (or subdomain) |
| Application startup file | `server.js` |

Click **Create**, then **Stop App** for now.

## 3. Upload the files

1. cPanel → **File Manager**, open `/home/<your-user>/merrycart`.
2. Delete the sample `app.js` / `public` that cPanel created there.
3. **Upload** `deploy.zip`, then right-click it → **Extract**. You should now see `server.js`, `.next/`, `node_modules/`, `public/` and `package.json` directly in `merrycart/`.
   (Turn on *Settings → Show Hidden Files* to see `.next`.)
4. Delete `deploy.zip` from the server.

> Do **not** click "Run NPM Install". `node_modules` is already included.

## 4. Environment variables

In **Setup Node.js App → Edit** your app → *Environment variables*, add:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.com` |
| `SUPABASE_URL` | from Supabase → Project Settings → API |
| `SUPABASE_SECRET_KEY` | from Supabase (server-only secret; older installs may use `SUPABASE_SERVICE_ROLE_KEY`) |
| `SESSION_SECRET` | random 48+ characters |
| `ADMIN_USERNAME` | admin phone number, e.g. `9400954703` |
| `ADMIN_PASSWORD` | long, unique admin password |
| `OTP_PEPPER` | random 32+ characters |
| `SMS_PROVIDER` | `msg91`, `whatsapp` or `twilio` (for customer OTP features) |
| provider keys | e.g. `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (see `.env.example` / `lib/otp.ts`) |
| `SHOP_WHATSAPP_NUMBER` | e.g. `919876543210` |
| `LEGAL_DRINKING_AGE` | `23` |

To generate a random secret, run `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`.

Click **Save**, then **Start App** (or **Restart**).

## 5. Check it

- Open `https://yourdomain.com`. The home page should load.
- Open `https://yourdomain.com/admin`. Sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
- If you see an error page, open `merrycart/stderr.log` in File Manager to see the reason.

## Updating the site later

1. Run `npm run pack:cpanel` on your PC.
2. In cPanel, **Stop App**, then delete the old `.next` folder in `merrycart/`.
3. Upload and extract the new `deploy.zip` (overwrite all files).
4. **Restart** the app.

## Common problems

| Problem | Fix |
|---|---|
| 503 / "Incomplete response" | App not started, or the startup file isn't `server.js`. Check `stderr.log`. |
| Page loads with no styling | The `.next/static` folder is missing. Re-extract the zip with hidden files shown. |
| `SUPABASE_URL ... must be set` | An environment variable is missing or misspelled. Save and restart the app. |
| App keeps restarting / out of memory | The shared plan's RAM limit is too low. Ask the host to raise it (1 GB recommended) or use a VPS. |
| Admin sign-in fails | Check `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and that the username's phone is in `admin_allowlist`. |
