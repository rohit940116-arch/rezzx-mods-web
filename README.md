# REZZX MODS

A static, mobile-first access portal backed by Supabase's free-tier Postgres, Auth, private Storage, and Edge Functions. The customer route (`/`) contains only access-key login and the customer dashboard. The independent `/admin` route uses Supabase administrator accounts. Access keys and configuration files are never validated or served using browser-only logic.

## Free services used

- **Static hosting:** GitHub Pages or Vercel Hobby.
- **Database, admin authentication, private file storage, server functions:** Supabase Free.
- **Bot verification:** Cloudflare Turnstile.
- No paid AI, billing-enabled cloud storage, Google sign-in, or public admin signup is used. Free plans have usage and retention limits that can change; stay within the providers' current free quotas.

## Deploy the backend

1. Create a Supabase project on its free plan. Copy its project URL, publishable key, and project reference from **Project Settings → API**.
2. Install the Supabase CLI and link this checkout to the project:

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

   The migration creates the tables, private `private-configs` bucket (10 MB per file), indexes, and server-only database functions. Row-level security is enabled without public table policies; the Edge Functions use the service-role key server-side.

3. Create a Cloudflare Turnstile widget for the final public domain. Set the project secrets (the Supabase runtime supplies its own URL and service-role key):

   ```sh
   supabase secrets set KEY_HASH_SECRET=YOUR_RANDOM_SECRET TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY ALLOWED_ORIGIN=https://YOUR_PUBLIC_DOMAIN
   ```

   Generate a unique, high-entropy `KEY_HASH_SECRET` (at least 32 random bytes) with a password manager or a secure local random generator. Keep it private and do not reuse it. `ALLOWED_ORIGIN` should be the exact deployed origin with no trailing slash; omit it only if you intentionally want wildcard CORS.

4. Deploy the functions:

   ```sh
   supabase functions deploy portal
   supabase functions deploy admin
   ```

   Function JWT verification is disabled because customer requests use opaque server-validated sessions and admin requests are checked against Supabase Auth plus `admin_users`. Do not change the service-role key or key-hash secret after issuing access keys unless you intend to invalidate them.

## Create the first administrator

1. In Supabase **Authentication → Users**, create/invite the administrator account and set its password. Disable public signups in Auth settings.
2. Copy the new user's UUID and run this in the Supabase SQL editor:

   ```sql
   insert into public.admin_users (user_id)
   values ('AUTH_USER_UUID');
   ```

Only user IDs in `admin_users` can call the admin Edge Function. There are no built-in credentials or public signup links. To remove an administrator, delete that user's row from `admin_users`.

## Deploy the frontend

1. Set the public browser values in [`config.js`](config.js):

   ```js
   window.REZZX_CONFIG = {
     supabaseUrl: "https://vahykmslcicbbhqqgwxc.supabase.co",
     supabasePublishableKey: "sb_publishable_BFmboczU0H7MiZMNDkCl6Q_z4NhH5Li",
     turnstileSiteKey: "YOUR_TURNSTILE_SITE_KEY"
   };
   ```

   The publishable key and Turnstile site key are public values. Never put `SUPABASE_SERVICE_ROLE_KEY`, `KEY_HASH_SECRET`, or the Turnstile secret in this file or any frontend environment variable.

2. **GitHub Pages:** enable Pages for the repository's default branch and root folder. `404.html` routes `/admin` back through the single-page app.
3. **Vercel:** import the repository and deploy with the default static settings. `vercel.json` rewrites `/admin` to the app entry point.
4. Open `/admin`, sign in with the administrator account, generate access keys, upload private configurations, assign each file to keys, then publish and enable it.

## Runtime behavior

- Access keys use the `REZZX-XXXX-XXXX-XXXX` format. Only an HMAC hash is stored; newly generated or replaced keys are shown once. Save them immediately. The admin CSV export contains masked identifiers and metadata, not recoverable plaintext keys.
- Access-key login requires a valid Turnstile response. The Edge Function checks key status and expiry, rate-limits attempts, and atomically binds a key to the first browser device ID. Resetting the binding in `/admin` allows the next login to claim it. This is browser-profile binding, not hardware attestation.
- Portal sessions and HAPP subscription tokens are random, server-validated, revocable, and expire no later than the key. Treat a copied subscription URL as a password: anyone holding it can fetch that assigned configuration until it expires or the key/session is revoked.
- Files are private until uploaded, assigned to keys, published, and enabled. User downloads are authorized server-side; direct Storage policies are not exposed to browser users.
- `ADD TO HAPP` opens `happ://add/<encoded-subscription-url>`. If the HAPP app does not open, use **COPY CONFIG** or **DOWNLOAD CONFIG** and import the URL/file manually. Turn the VPN on inside HAPP after importing.
- Regions filter the admin-configured file entries. The portal does not synthesize VPN profiles or alter uploaded configuration contents.
- Dashboard language preferences include English, Hindi, Arabic, Thai, Portuguese, Indonesian, and Bengali. Admin authentication is email/password via Supabase Auth; customer access never prompts for email, password, or Google sign-in.
- Analytics and overview values come from database records. Optional AI chat is intentionally absent unless a separately configured backend is added.

## Local checks

Serve the repository root with any static file server and configure `config.js`. Supabase Edge Functions are written for the Deno runtime; use the Supabase CLI to validate and deploy them. Do not test access-key login against real customer keys in a public or untrusted environment.
