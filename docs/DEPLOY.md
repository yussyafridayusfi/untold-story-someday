# Deploying untold story, someday for free

This guide puts the app online without a paid plan. It covers two setups:

- **Setup A (recommended): everything on Render.** One Render service runs the API and serves the web app.
- **Setup B: the web app on Netlify, the API on Render.** Netlify passes `/api` requests on to Render.

Both setups use the same database, email and scheduler services. Free tiers change often. The limits below were right when this guide was written (December 2026), but check each service's pricing page before you start.

## What the app needs from a host

| Part | What it is | Needs |
| --- | --- | --- |
| Web app | `apps/web`, a React app that Vite builds into static files in `apps/web/dist` | Any static host |
| API | `apps/api`, an Express server (`npm start -w apps/api`) | A host that runs **a long-lived Node 20.12+ process**, not only serverless functions |
| Database | PostgreSQL. Drizzle migrations live in `apps/api/drizzle` | Any Postgres 14+ with SSL |
| Email | Any SMTP server. Used for confirmation links and letters by email | SMTP host, port, login and password |
| Scheduler | Something that calls `POST /api/internal/letters/deliver` every 15 minutes | Any free cron service that can send a header |

Two details decide how the pieces fit together:

1. **The session cookie is `SameSite=Lax`** (see [session.js](../apps/api/src/lib/session.js)). Browsers only send it when the page and the API share one site. If the web app is on `something.netlify.app` and calls `something.onrender.com` directly, sign-in looks like it works, but every request after it gets a 401. So the browser must always reach the API at the **same address as the page**. In Setup A that's because one server serves both. In Setup B, Netlify forwards `/api/*` to Render.
2. **Production refuses to start without some settings** (see [config.js](../apps/api/src/config.js)): a real `JWT_SECRET` (at least 32 characters, and not the example one), `SMTP_HOST` and `CRON_SECRET`. The error message in the host's log names the missing one.

### Why the API can't run on Netlify itself

Netlify (and Vercel's free plan) run back-end code as short serverless functions, not as a server that stays up. This API keeps a Postgres connection pool open, uses `bcrypt` (a native module) and serves the web app itself. Running it as functions would need code changes. So Netlify hosts only the web app, and the API runs on a Node host.

## The shared pieces (do these first, for either setup)

### 1. Database: Neon (free)

Neon's free plan has about 0.5 GB of storage and doesn't expire. Render's own free Postgres is deleted after 30 days, so don't use it for real data.

1. Sign up at neon.tech and create a project. Pick the region closest to where the API will run.
2. Copy the connection string. It looks like `postgres://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`. Keep `?sslmode=require` at the end.
3. This string is your `DATABASE_URL`. You don't need to create tables by hand: the API's start command runs the migrations.

Other free choices:
- **Supabase** works too: use its "Session pooler" connection string. Its free projects pause after a week with no activity, and you have to resume them from its dashboard.
- **Aiven** has a small free Postgres plan.

### 2. Email: Brevo (free, about 300 emails a day)

The app only sends email when someone presses **Send me a link to confirm it** in Settings, or when a letter is set to arrive by email. Sign-up sends nothing. Production still needs SMTP settings to start.

1. Sign up at brevo.com.
2. Under **Senders**, add and verify the address you'll send from.
3. Under **SMTP & API**, create an SMTP key. Note the SMTP login and the key.
4. The settings you'll need: host `smtp-relay.brevo.com`, port `587`, `SMTP_SECURE=false`.

A Gmail account with an app password works too: host `smtp.gmail.com`, port `587`.

### 3. Secrets

Generate two long random strings, one for `JWT_SECRET` and one for `CRON_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it twice. Don't reuse the value from your local `.env`, and never commit either one.

### 4. Check the voicemail recordings (optional)

The ready-made voicemails play from a shared Google Drive folder (`CALLS_DRIVE_FOLDER`; the default is the project's shared folder). Before deploying, check that the folder is reachable:

```bash
npm run calls:check -w apps/api
```

---

## Setup A (recommended): one Render service

The API serves the built web app when `NODE_ENV=production` and `apps/web/dist` exists (see [app.js](../apps/api/src/app.js)). So one service hosts the whole site at one address.

Render's free web service sleeps after about 15 idle minutes. The first visit after that takes about 30 to 60 seconds while it wakes up. One service running all month fits within the free 750 instance hours.

### A1. Create the web service

1. Push the repository to GitHub (or GitLab).
2. On render.com: **New → Web Service**, then pick the repository.
3. Fill in:

| Field | Value |
| --- | --- |
| Runtime | Node |
| Branch | the branch you deploy from, e.g. `main` |
| Root directory | leave empty (the repository root) |
| Build command | `npm ci --include=dev && npm run build -w apps/web` |
| Start command | `npm run db:migrate -w apps/api && npm start -w apps/api` |
| Instance type | Free |
| Health check path | `/health` |

`--include=dev` is needed because, with `NODE_ENV=production`, `npm ci` would otherwise skip Vite and drizzle-kit. The build needs Vite, and the migrations need drizzle-kit.

The start command runs the migrations before the server starts, so new tables arrive with each deploy.

### A2. Environment variables

In the service's **Environment** tab:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `DATABASE_URL` | the Neon connection string, with `?sslmode=require` |
| `JWT_SECRET` | the first random string |
| `CRON_SECRET` | the second random string |
| `APP_URL` | `https://<your-service>.onrender.com` (the address that links in emails point to) |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` | your Brevo SMTP login |
| `SMTP_PASS` | your Brevo SMTP key |
| `MAIL_FROM` | `untold story, someday <the-sender-you-verified@example.com>` |
| `CALLS_DRIVE_FOLDER` | optional; leave it out to use the default folder |
| `SESSION_MINUTES` / `SESSION_MAX_HOURS` | optional; the defaults are 5 and 12 |

**Leave these unset:**
- `VITE_API_URL`: unset, the built app calls `/api` on its own address.
- `WEB_ORIGIN`: only needed when another site calls the API directly, which doesn't happen here.
- `API_PORT`: Render sets `PORT` for you, and the API listens on `API_PORT` (default 4000). Render detects the open port. If the deploy log says no open port was found, set `API_PORT` to the value of Render's `PORT` (usually `10000`).
- `TRUST_PROXY`: it defaults to `1` in production, which matches Render's single proxy.

### A3. Deploy and check

1. Press **Create Web Service** and watch the log. The build takes a few minutes. A start error such as `Invalid environment configuration: SMTP_HOST: …` names the missing variable.
2. Open `https://<your-service>.onrender.com/health`. It should show `{"ok":true}`, which means the database connection works.
3. Open the site, sign up (any name and any email, even a made-up one) and walk around the island.
4. To test email, go to **Settings → Email**, enter a real address of yours and press **Send me a link to confirm it**. The email should arrive through Brevo.

Then set up the scheduler (see **The letter scheduler** below).

---

## Setup B: the web app on Netlify, the API on Render

Use this setup when you want Netlify's CDN for the pages: they load instantly even while the API sleeps. Netlify's free plan covers a small personal site easily.

The trick is a Netlify **proxy rule**. The browser calls `https://<your-site>.netlify.app/api/...`, and Netlify forwards it to Render. To the browser, the page and the API share one address, so the session cookie works.

### B1. The API on Render

Follow Setup A, with these differences:

| Field | Value |
| --- | --- |
| Build command | `npm ci --include=dev` (no web build needed) |
| Start command | `npm run db:migrate -w apps/api && npm start -w apps/api` |
| `APP_URL` | `https://<your-site>.netlify.app` (email links must open the **Netlify** site) |

All other variables are the same as in A2. Without `apps/web/dist`, the API serves only `/api` and `/health`.

Note the Render address (`https://<your-service>.onrender.com`), because the next step needs it.

### B2. The web app on Netlify

1. Add a file named `netlify.toml` at the repository root, with your Render address in place of the placeholder:

   ```toml
   [build]
     command = "npm run build"
     publish = "apps/web/dist"

   [build.environment]
     NODE_VERSION = "22"

   # Send API calls to Render. status 200 makes it a proxy, not a redirect, so the browser
   # stays on the Netlify address and the session cookie stays first-party.
   [[redirects]]
     from = "/api/*"
     to = "https://<your-service>.onrender.com/api/:splat"
     status = 200
     force = true

   # Every other page (/letters/abc, /settings...) is the React app's to route.
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

   The order matters: the `/api/*` rule must come first.

2. On netlify.com: **Add new site → Import an existing project**, then pick the repository. Netlify reads `netlify.toml`, so leave the build fields as they are.
3. **Don't set `VITE_API_URL`** in Netlify. If it's set, the app calls Render directly, and the cookie is lost (see the top of this guide).
4. Deploy. Then open `https://<your-site>.netlify.app/api/health`. It should show `{"ok":true}`, which means the proxy reaches Render.

### B3. Things to know about Setup B

- **Cold starts.** Netlify gives up on a proxied request after about half a minute. If Render is asleep, the first request after a quiet spell may fail with a 502 or 504 while Render wakes up. Reload after a few seconds. Netlify's docs list the exact proxy timeout.
- **Rate limits.** Requests now pass through Netlify, so the API sees Netlify's server addresses instead of visitors' addresses. With the default `TRUST_PROXY=1`, the sign-in limits apply per Netlify server, not per visitor. That's fine for a personal app. Only raise it to `2` after checking that Netlify adds the visitor's address to the `X-Forwarded-For` header. Otherwise a visitor could fake their address and get around the limits.
- **The scheduler** calls Render directly (`https://<your-service>.onrender.com/api/...`), not through Netlify.
- **Changing the Render address** means editing `netlify.toml` and redeploying Netlify.

---

## The letter scheduler: cron-job.org (both setups)

A free server sleeps, so it can't run timers on its own. Instead, a free cron service calls the delivery route every 15 minutes, and each call also wakes the server up.

1. Sign up at cron-job.org and create a cron job:
   - **URL:** `https://<your-service>.onrender.com/api/internal/letters/deliver`
   - **Method:** `POST`
   - **Header:** `Authorization: Bearer <CRON_SECRET>`
   - **Schedule:** every 15 minutes
2. To test it, write a letter, choose **Email it to me** (this needs a confirmed email), and set it to arrive about 20 minutes from now. When it's sent, the job history shows `{ "sent": 1, … }`.

The first call to a sleeping server may time out while the server wakes up. That's fine: letters wait in the database, and the next call sends them. Failed sends are retried up to 5 times.

---

## Other free hosts for the API

Any host that runs a Node process all the time works, with the same build and start commands as in Setup B1. Some options, to check against current pricing:

| Host | Free plan, roughly | Notes |
| --- | --- | --- |
| Render | 1 free web service, sleeps after 15 idle minutes | Used in this guide |
| Koyeb | 1 small free web service | Set the build and start commands from B1, and the port to `4000` (or set `API_PORT` to its port) |
| Railway | Trial credit only, then paid | Easy, but not free for long |
| Fly.io | No free plan for new accounts | Pay as you go |
| Vercel / Netlify Functions | Serverless only | The API would need changes (see "Why the API can't run on Netlify itself") |

If a host's proxy count is different from Render's, set `TRUST_PROXY` to match. If you're unsure, leave it at its default.

---

## After deploying

### Updating

Push to the deploy branch. Render (and Netlify) rebuild by themselves. Migrations run on every start, so a new table in `apps/api/drizzle` reaches the database with the deploy. The jar's curated notes in [jarNotes.js](../apps/api/src/db/jarNotes.js) are also refreshed on every start.

### Backups

Neon keeps a short restore window on its free plan. To keep your own copy, run the backup script from your machine against the Neon database:

```bash
DATABASE_URL="<the Neon connection string>" BACKUP_MODE=local npm run backup
```

This needs bash (Git Bash on Windows) and `pg_dump` 14 or newer on your `PATH`. Dumps go to `backups/`. The script's header shows how to restore one.

### Checklist

- [ ] `/health` (or `/api/health` in Setup B) shows `{"ok":true}`
- [ ] Sign up, sign out and sign in again
- [ ] Reload a deep page such as `/settings`: it loads, not a 404
- [ ] Settings → Email → **Send me a link to confirm it**: the email arrives and the link opens the site
- [ ] A voicemail plays in the phone booth
- [ ] A letter set to arrive by email arrives within 15 minutes of its time
- [ ] `JWT_SECRET` and `CRON_SECRET` exist only in the host's settings, never in the repository

## Troubleshooting

| What you see | Likely cause | Fix |
| --- | --- | --- |
| The deploy log shows `Invalid environment configuration` | A required variable is missing or too short | Set the variable it names (see A2) |
| `JWT_SECRET is still the example value` | The example `.env` value was copied | Generate a new one (see **Secrets**) |
| `/health` fails, or the log shows `ECONNREFUSED` or an SSL error | Wrong `DATABASE_URL` | Copy the string from Neon again, with `?sslmode=require` |
| Migrations fail with `drizzle-kit: not found` | The build skipped dev dependencies | Use `npm ci --include=dev` as the build command |
| Sign-in works, but the next page says you're signed out | The browser is calling the API on another address | Unset `VITE_API_URL`, and in Setup B check the `/api/*` proxy rule |
| Deep links (`/settings`) show "Page not found" on Netlify | The catch-all rule is missing | Add the `/*` → `/index.html` rule after the `/api/*` rule |
| 502/504 on the first visit | Render was asleep | Wait a few seconds and reload |
| Confirmation emails never arrive | The sender isn't verified, or the SMTP key is wrong | Check Brevo's Senders page and its logs; check `MAIL_FROM` uses the verified address |
| Email links open `localhost` | `APP_URL` wasn't set | Set it to the public site address and redeploy |
| Letters never get emailed | The scheduler isn't calling, or the secret doesn't match | Check cron-job.org's history. A 404 means the API has no `CRON_SECRET`, or the header doesn't match it exactly (`Authorization: Bearer <CRON_SECRET>`) |
