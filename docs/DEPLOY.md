# Deploying untold story, someday for free (Vercel + Postgres)

The whole app runs on one free Vercel project, with a free Postgres database added from Vercel's **Storage** tab. Email is left out: letters open inside the app on their day.

```text
Browser ──► Vercel   the built React app (CDN) and the Express API (one function, under /api)
              │
              ▼
            Neon     Postgres, created and connected from Vercel's Storage tab
```

Vercel's own "Vercel Postgres" was retired. Postgres from the Storage tab is now provided by **Neon** through the Vercel Marketplace, and it has a free plan. You manage it from Vercel; it bills, and you sign in, through your Vercel account.

| Part | Free plan | Good to know |
| --- | --- | --- |
| Vercel Hobby | 1,000,000 function calls a month | Personal, non-commercial use. The GitHub repository must be on a personal account, not an organization |
| Neon Free | 0.5 GB per project | The database sleeps after a few idle minutes and wakes on the next request, which adds about a second |

Free plans change, so check both pricing pages before you start.

## How the repository is set up for Vercel

Nothing here needs changing; it's for reference.

- [vercel.json](../vercel.json) tells Vercel how to build:
  - **Install:** `npm ci --include=dev`, because the build needs Vite and drizzle-kit.
  - **Build:** run the database migrations, then build the web app into `apps/web/dist`. Migrations use the direct database address (`DATABASE_URL_UNPOOLED`) when there is one.
  - **Region:** `sin1` (Singapore). Keep the database in the same region.
  - **Routes:** `/api/*` and `/health` go to the API, and every other page goes to the React app.
- [api/index.js](../api/index.js) is the API as one Vercel function. It wraps the same Express app as `npm run dev`.

Because the pages and the API share one address, the sign-in cookie works with no extra setup.

---

## 1. Make two secret keys

On your computer, run this twice and keep both results:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The first is `JWT_SECRET`, which signs sign-in sessions. The second is `CRON_SECRET`. Production requires `CRON_SECRET` even without email, though nothing uses it then. Never commit either one.

## 2. Import the project

1. Sign up at **vercel.com** with your GitHub account (Hobby plan).
2. Press **Add New… → Project** and import `untold-story-someday`.
3. Leave **Framework Preset**, **Root Directory** and the build settings as they are. `vercel.json` sets them.
4. Open **Environment Variables** and add:

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | the first key from step 1 |
| `CRON_SECRET` | the second key from step 1 |
| `SMTP_HOST` | `smtp.invalid` |

`SMTP_HOST` is a placeholder. Production refuses to start without it (see [config.js](../apps/api/src/config.js)), and `smtp.invalid` points nowhere, so no email is ever sent.

5. Press **Deploy**. **This first deploy fails** with `DATABASE_URL is not set`. That's expected: the database comes next.

## 3. Add the database

1. In the project, open the **Storage** tab and press **Create Database**.
2. Choose **Neon** (Serverless Postgres), then **Continue**.
3. Region: **Singapore (aws-ap-southeast-1)**, to match `sin1` in `vercel.json`. Plan: **Free**. Give it a name and create it.
4. When asked which environments to connect, keep **Production** and **Preview** ticked, then **Connect**.

Vercel now adds `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and a few more variables to the project. Neon's addresses already end in `sslmode=require`, which is what the app needs.

## 4. Deploy again

1. Open **Deployments**, press **⋯** on the failed deployment, then **Redeploy**.
2. In the build log, look for `migrations applied successfully`, then `built in`.
3. Open `https://<your-project>.vercel.app/health`. It should show `{"ok":true}`.
4. Open the site, sign up, and walk around the island. Reload `/settings` to check deep links load.

The app is live. Every push to the production branch deploys again, and the build applies any new migrations first.

**Which branch is production:** Vercel uses the repository's default branch, usually `main`. To deploy from another branch, change it under **Settings → Environments → Production → Branch Tracking**. Pushes to other branches make preview deployments, which share the same database.

---

## Using it without email

- Write letters with **Email it to me** off. They open in the Time capsule on their day either way. With it on, no email is sent, and after a few tries the letter is marked as one that couldn't be emailed. It still opens in the app.
- In **Settings**, ignore **Send me a link to confirm it**. It says a link was sent, but none arrives.
- Leave the default letter email in Settings empty, so new letters start with email off.

## Backups

Neon's free plan keeps a short restore window. To keep your own copy, take `DATABASE_URL_UNPOOLED` from Vercel's **Settings → Environment Variables** and run this in Git Bash. It needs PostgreSQL's `pg_dump` at least as new as the database (shown in Neon's console):

```bash
DATABASE_URL='<DATABASE_URL_UNPOOLED>' BACKUP_MODE=local npm run backup
```

Dumps go to `backups/`, and the header of [backup.sh](../scripts/backup.sh) shows how to restore one. They contain everyone's journal, so keep them private.

## Known limits

- **Sign-in limits are counted per function copy.** Vercel can run several copies at once, each counting failed sign-ins separately. That's fine for a personal app.
- **Logs** on the Hobby plan are kept for 1 hour.
- The first request after a quiet spell takes a moment longer while the function and the database wake up.

## Troubleshooting

| What you see | Cause | Fix |
| --- | --- | --- |
| Build: `DATABASE_URL is not set` | No database is connected yet | Do step 3, then redeploy |
| Function log: `Invalid environment configuration: …` | A variable from step 2 is missing or too short | Add the variable it names, then redeploy (changed variables only apply to new deployments) |
| `JWT_SECRET is still the example value` | The value from `.env.example` was copied | Make a new key (step 1) |
| Build: `drizzle-kit: not found` | The install skipped dev dependencies | Check the project hasn't overridden the install command from `vercel.json` |
| `/health` shows 500, and the log mentions a connection error | The database isn't connected to this environment | Storage → the database → connect it to Production, then redeploy |
| Sign-in works, but the next page says you're signed out | `VITE_API_URL` is set in Vercel | Delete it and redeploy |
| A page asks you to log in to Vercel | You opened a single deployment's own address | Use `https://<your-project>.vercel.app` |
| Deployment fails: region not allowed | The plan doesn't allow the region in `vercel.json` | Change `regions` to one region your plan allows, and use the same one for the database |
