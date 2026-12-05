# 13 — Deploying the Lipa Budget Tracker on Render Free + Neon PostgreSQL Free

This guide takes you from a clean GitHub repository to a live public URL with **zero cost** and
**no persistent disk**.

**Target stack**

| Layer | Service | Plan |
| --- | --- | --- |
| Application | Render Web Service (Node) | Free |
| Database | Neon PostgreSQL | Free |
| Source | GitHub | Free |

**Why the old deployment crashed.** The previous build used `better-sqlite3` and tried to create
`/var/data` on startup (`EACCES: permission denied, mkdir '/var/data'`). Render Free does not offer
persistent disks, so that directory can never exist. This version keeps **all** state in Neon and
performs **no filesystem writes at runtime**, which removes the failure entirely.

---

## Part 1 — Create the Neon database

1. Go to <https://neon.tech> and sign in (GitHub or Google works).
2. Click **New Project**.
   - **Name:** `lipa-budget-tracker`
   - **Postgres version:** 16 (default is fine)
   - **Region:** choose the one closest to your Render region (e.g. `AWS ap-southeast-1` for
     Singapore).
3. After the project is created, open the **Dashboard → Connection Details** panel.
4. Make sure **Connection pooling** is **enabled** (this is the default). Copy the string that looks
   like:

   ```
   postgresql://neondb_owner:npg_XXXXXXXXXXXX@ep-cool-name-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

   > Use the **pooler** host (it contains `-pooler`). Render Free instances open several
   > short-lived connections; the pooler keeps you inside Neon's free connection budget.

5. Keep this string secret. It is your `DATABASE_URL`.

**Optional — verify the connection from your machine**

```bash
export DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
npm run db:init
npm run db:check
```

`db:init` creates all 13 tables and the first administrator. `db:check` prints a PASS/FAIL table.

---

## Part 2 — Push the project to GitHub

```bash
cd lipa-budget-tracker

git init
git add .
git commit -m "Migrate Lipa Budget Tracker to PostgreSQL and prepare for Render"

git branch -M main
git remote add origin https://github.com/<your-username>/lipa-budget-tracker.git
git push -u origin main
```

Before pushing, confirm that no secrets are staged:

```bash
git status --short
git check-ignore -v .env.local      # should print a match, i.e. it IS ignored
```

Only `.env.example` (placeholders) should be committed. `.gitignore` already excludes
`.env`, `.env.local`, `node_modules/`, `.next/`, `data/` and `*.db`.

---

## Part 3 — Create the Render web service

### Option A — Blueprint (fastest)

The repository contains `render.yaml`, which declares the service, build command, start command,
health check and environment variables.

1. In the Render dashboard click **New → Blueprint**.
2. Connect GitHub and select the repository.
3. Render reads `render.yaml` and shows the plan. Click **Apply**.
4. When prompted for `DATABASE_URL`, paste the Neon pooled connection string.
5. `AUTH_SECRET` is generated automatically by Render (`generateValue: true`).
6. Wait for the first deploy to finish.

### Option B — Manual web service

1. **New → Web Service** → connect the repository.
2. Fill in:

   | Field | Value |
   | --- | --- |
   | Name | `lipa-budget-tracker` |
   | Region | Singapore (or nearest) |
   | Branch | `main` |
   | Runtime | Node |
   | Build Command | `npm install && npm run build` |
   | Start Command | `npm run start` |
   | Instance Type | **Free** |
   | Health Check Path | `/` |

3. Under **Environment → Environment Variables**, add:

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | your Neon pooled connection string |
   | `AUTH_SECRET` | output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `NODE_VERSION` | `22.11.0` |
   | `PG_POOL_MAX` | `5` |

4. **Do not** add a disk. **Do not** set `LIPA_DATA_DIR`. Neither is used.
5. Click **Create Web Service**.

### What the start command does

`npm run start` runs `next start`, which binds to the port Render provides through `$PORT`
automatically. No hardcoded port, no `0.0.0.0` workaround needed.

---

## Part 4 — First-run verification

Once the deploy is green, open these URLs (replace the host with yours):

| Check | URL | Expected |
| --- | --- | --- |
| Home page | `https://lipa-budget-tracker.onrender.com/` | 200, empty-state cards |
| Dashboard | `/dashboard` | 200 |
| Admin login | `/admin/login` | 200, login form |
| Admin area (logged out) | `/admin` | redirect to `/admin/login` |
| API (logged out) | `/api/admin/departments` | `401 Unauthorized` |

Then sign in with:

- **Email:** `admin@lipabudget.gov.ph`
- **Password:** `LipaAdmin2025!`

Go to **Admin → Account Settings** and change the password immediately.

The schema is created automatically on the first request, so no manual SQL is required. If you
prefer to create it during the deploy instead, add `npm run db:init &&` to the start command, or run
it once from your machine against the Neon URL.

---

## Part 5 — Redeploys and restarts

- **Every redeploy** re-runs `npm install && npm run build`; the database is untouched.
- **Restarts** (manual, or after the Free plan sleeps the service) reconnect to Neon through the
  pool. Data persists because it never lived on the Render instance.
- **Rollbacks** in Render only change the running code; the Neon database keeps its data.
- Schema changes are additive and idempotent (`CREATE TABLE IF NOT EXISTS`,
  `CREATE INDEX IF NOT EXISTS`), so a redeploy against an existing database is safe.

---

## Part 6 — Free-plan behaviour you should expect

| Behaviour | Detail | Impact |
| --- | --- | --- |
| Sleep after 15 min idle | Render Free spins the service down | First request afterwards takes ~10–30 s |
| Ephemeral filesystem | Anything written to disk is lost on restart | None — this app writes nothing to disk |
| 750 instance hours/month | Enough for one always-on service | Fine for a single deployment |
| Neon auto-suspend | Database suspends after ~5 min idle | First query after idle takes ~500 ms |
| Neon storage 0.5 GB | Plenty for years of budget records | Monitor in the Neon dashboard |

---

## Part 7 — Custom domain (optional)

1. Render → your service → **Settings → Custom Domains → Add Custom Domain**.
2. Add the CNAME record Render shows you at your DNS provider.
3. Wait for the certificate to be issued (usually a few minutes).
4. Set `NODE_ENV=production` (already set by the blueprint) so the session cookie is `Secure`.

---

## Part 8 — Troubleshooting the deployment

| Symptom | Fix |
| --- | --- |
| Build fails: `Cannot find module 'pg'` | `package-lock.json` was not committed. Commit it and redeploy. |
| Build fails: type errors | Run `npx tsc --noEmit` locally and fix before pushing. |
| `DATABASE_URL is not set` at runtime | Add the variable in Render → Environment, then **Manual Deploy → Clear build cache & deploy**. |
| `password authentication failed` | The connection string was truncated or the password rotated. Re-copy from Neon. |
| `too many connections` | Set `PG_POOL_MAX=3`. |
| Pages 500 with `relation ... does not exist` | `db/schema.sql` was not committed, or `DATABASE_URL` points at a different database. Run `npm run db:check`. |
| Login succeeds but `/admin` bounces back to login | `AUTH_SECRET` changed between deploys. Sign in again. |
| `EACCES ... /var/data` | You deployed the old commit. Confirm `lib/db.ts` has no `fs.mkdirSync`. |

---

## Appendix — Environment variable reference

```dotenv
# Required
DATABASE_URL=postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
AUTH_SECRET=<48-byte hex string>

# Optional
PGSSL=disable        # only for a local database without TLS
PG_POOL_MAX=5        # pooled connections per instance
ADMIN_PASSWORD=...   # initial admin password for scripts/db-init.mjs
PORT=10000           # set by Render automatically
NODE_ENV=production  # set by Render automatically
```
