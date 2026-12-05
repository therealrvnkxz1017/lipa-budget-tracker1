# 4. Deploying LIPA BUDGET TRACKER on Netlify

This guide is written for a beginner. Follow it top to bottom. Commands are exact.

---

## 4.1 Read this first — what will and will not work

LIPA BUDGET TRACKER is **not a static website**. It is a Next.js 14 application with:

- server-rendered pages that read from a database on every request, and
- an embedded **SQLite** database file (`data/lipa.db`) written through the native module `better-sqlite3`.

Netlify runs Next.js inside **serverless functions**. Those functions:

- can run Node.js code, so the pages and API routes will execute;
- have a **read-only application directory**, and
- have an **ephemeral `/tmp`** that is wiped on every cold start and every deploy.

**Therefore:**

| Capability | On Netlify |
|---|---|
| Public pages render | ✅ Yes |
| Admin login | ✅ Yes (until the function restarts) |
| Create/edit/delete records | ⚠️ Works, but **data is lost** when the function instance recycles |
| Feedback submissions | ⚠️ Same |
| Backup/restore | ⚠️ Only within the same warm instance |
| Permanent data | ❌ No |

The configuration below sets `LIPA_DATA_DIR=/tmp/lipa` so the app **runs without crashing** and is fully demonstrable. It is suitable for a **live demo, UI review, or thesis defence**, not for production record-keeping.

For permanent data you have two real options:

1. **Host on a platform with a persistent disk** (Render, Railway, Fly.io with a volume, or a VPS). See §4.9.
2. **Migrate SQLite to a hosted database** (Turso/libSQL is the smallest change because it speaks SQLite SQL). See §4.10.

Do not describe a Netlify deployment as "production-ready with permanent data" — it is not, and this document will not pretend otherwise.

---

## 4.2 What you need before starting

1. A free **GitHub** account.
2. A free **Netlify** account (sign in with GitHub).
3. **Node.js 20 or newer** installed on your computer.
4. The project folder `lipa-budget-tracker/`.

Check Node:

```bash
node -v      # must print v20.x or higher
npm -v
```

---

## 4.3 Step 1 — test the project locally first

Never deploy something you have not run locally.

```bash
cd lipa-budget-tracker
npm install
npm run build
npm run start
```

Open <http://localhost:3000>. You should see the blue glass homepage. Sign in at `/admin/login` with the seeded credentials from the README.

> If `npm install` reports that install scripts were blocked for `better-sqlite3`, run:
> ```bash
> npm install-scripts approve better-sqlite3
> npm rebuild better-sqlite3
> ```
> This is an npm security prompt, not a project bug.

Stop the server with `Ctrl + C`.

---

## 4.4 Step 2 — push the project to GitHub

```bash
cd lipa-budget-tracker
git init
git add .
git commit -m "LIPA Budget Tracker"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/lipa-budget-tracker.git
git push -u origin main
```

**Before committing, confirm that these are NOT included** (the supplied `.gitignore` already excludes them):

```
node_modules/
.next/
data/
.env.local
```

`data/` must not be committed: it contains the database and backups, and the app recreates it automatically.

---

## 4.5 Step 3 — add the Netlify configuration file

The project already contains `netlify.toml` at its root:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "20"
  NPM_FLAGS = "--no-audit --no-fund"
  LIPA_DATA_DIR = "/tmp/lipa"

[[plugins]]
  package = "@netlify/plugin-nextjs"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "SAMEORIGIN"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
```

What each part does:

- `command` — the build command Netlify runs.
- `publish = ".next"` — the Next.js build output. The Next.js runtime plugin reads it.
- `NODE_VERSION = "20"` — pins the runtime; Next.js 14 and the native SQLite module both require Node 18+ (20 recommended).
- `LIPA_DATA_DIR = "/tmp/lipa"` — the only writable location in a Netlify Function.
- `[[plugins]] @netlify/plugin-nextjs` — the official adapter that turns App Router pages and route handlers into Netlify Functions. **Without it, dynamic routes and API endpoints will 404.**
- `[[headers]]` — basic security headers.

Commit it:

```bash
git add netlify.toml
git commit -m "Add Netlify configuration"
git push
```

---

## 4.6 Step 4 — create the Netlify site

1. Go to <https://app.netlify.com> and sign in.
2. Click **Add new site → Import an existing project**.
3. Choose **GitHub**, authorise Netlify, and select `lipa-budget-tracker`.
4. Netlify reads `netlify.toml` and pre-fills:
   - **Build command:** `npm run build`
   - **Publish directory:** `.next`
5. Leave **Base directory** empty (the repo root is the app root).
6. Click **Deploy site**.

The first build takes roughly 2–5 minutes. Watch the deploy log. A successful log ends with something like:

```
✓ Compiled successfully
✓ Generating static pages
Build script success
```

If you see `Failed to load config` or `next: not found`, the base directory or build command is wrong.

---

## 4.7 Step 5 — set environment variables

In Netlify: **Site configuration → Environment variables → Add a variable**.

| Key | Value | Required |
|---|---|---|
| `AUTH_SECRET` | a long random string | **Yes** |
| `LIPA_DATA_DIR` | `/tmp/lipa` | Already in `netlify.toml`; set it here too if you prefer |
| `NODE_VERSION` | `20` | Already in `netlify.toml` |

Generate a secret on your computer:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copy the output. Never reuse the development fallback secret in a public deployment, and never commit the value.

After adding variables, trigger **Deploys → Trigger deploy → Clear cache and deploy site**.

---

## 4.8 Step 6 — verify the deployment

Replace `YOUR-SITE` with the name Netlify gave you (e.g. `lipa-budget-tracker.netlify.app`).

```bash
curl -I https://YOUR-SITE.netlify.app/
curl -I https://YOUR-SITE.netlify.app/dashboard
curl -I https://YOUR-SITE.netlify.app/admin
curl -i -X POST https://YOUR-SITE.netlify.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@lipabudget.gov.ph","password":"LipaAdmin2025!"}'
```

Expected results:

| Check | Expected |
|---|---|
| `/` | `200 OK` and the homepage HTML |
| `/dashboard` | `200 OK` |
| `/admin` (no cookie) | `307` redirect to `/admin/login` |
| login POST | `200` with `{"ok":true,...}` and a `Set-Cookie: lipa_session=...; HttpOnly` |

Then in the browser: sign in, create a department, create a budget record, and confirm it appears on `/budget-records`. If it does, the deployment is functionally correct.

**Test the persistence limit honestly:** wait 15–20 minutes without traffic, reload `/budget-records`, and the record may be gone. That is the serverless filesystem, not a bug.

---

## 4.9 Option A — permanent data on a host with a disk

If you need data that survives restarts, deploy the same repository to a platform that gives the container a persistent volume.

### Render (example)

1. Create a **New → Web Service**, connect the repo.
2. Build command: `npm install && npm run build`
3. Start command: `npm run start`
4. Add a **Disk**: mount path `/var/data`, size 1 GB.
5. Environment variables:
   - `AUTH_SECRET=<your secret>`
   - `LIPA_DATA_DIR=/var/data`
6. Deploy. The database is created at `/var/data/lipa.db` and survives restarts and deploys.

### Railway / Fly.io

The same pattern applies: attach a volume, set `LIPA_DATA_DIR` to the mount path, and run `npm run start`.

### VPS (DigitalOcean, Linode, AWS Lightsail)

```bash
# on the server, with Node 20 installed
git clone https://github.com/YOUR-USERNAME/lipa-budget-tracker.git
cd lipa-budget-tracker
npm install
npm run build
AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")" \
LIPA_DATA_DIR=/var/lib/lipa \
npm run start
```

Put Nginx or Caddy in front for HTTPS, and run the process under `systemd` or `pm2` so it restarts on reboot.

---

## 4.10 Option B — migrate SQLite to Turso (for true serverless persistence)

Turso is hosted libSQL, which is SQLite-compatible. The change is contained in `lib/db.ts`.

1. Create a Turso database and get the URL and auth token.
2. Install the client:
   ```bash
   npm install @libsql/client
   ```
3. Replace the `better-sqlite3` connection with a libSQL client. The synchronous query style used throughout `lib/queries.ts` must become `await`-based, so this is a **code migration**, not a configuration flag. Budget time for it.
4. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in Netlify.
5. Remove `LIPA_DATA_DIR` (no local file is used).

This is the only way to get durable data on Netlify/Vercel without changing hosting. It was **not** implemented in this audit because it changes the data-access layer across the whole application and was outside the "fix, don't rebuild" scope.

---

## 4.11 Routing and redirects

No custom redirects are required. Next.js handles all routes:

- Public pages are file-system routes under `app/`.
- `/admin/*` protection is enforced by `app/admin/(dashboard)/layout.tsx` (server-side redirect) and by `requireAdmin()` in every API handler.
- API routes are `app/api/**/route.ts` and are served by the Netlify Next.js runtime.

If you later add a custom 404 page, create `app/not-found.tsx`; do not add a catch-all redirect, which would break dynamic routes.

---

## 4.12 Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build fails: `Cannot find module '../server/require-hook'` | Corrupt `node_modules` committed to the repo | Delete `node_modules`, ensure it is in `.gitignore`, redeploy |
| Build fails: `better-sqlite3` node-gyp error | Native module could not compile for the build image | Confirm `NODE_VERSION=20`; Netlify normally fetches a prebuilt binary. As a fallback add `NPM_FLAGS="--build-from-source"` |
| API routes return 404 | Next.js plugin missing | Ensure `[[plugins]] package = "@netlify/plugin-nextjs"` is present and redeploy |
| `500` on every page, log says `EROFS: read-only file system` | `LIPA_DATA_DIR` not set | Set it to `/tmp/lipa` and redeploy |
| Login works, then randomly logs out | New function instance with a different `/tmp` | Expected; see §4.1 |
| `Invalid email or password` for the seeded account | The database was created before the seed, or a previous password change persisted in a snapshot | Locally delete `data/lipa.db` and restart to reseed; on Netlify, redeploy to get a fresh `/tmp` |
| Data disappears after a redeploy | Ephemeral filesystem | Use §4.9 or §4.10 |

---

## 4.13 Deployment checklist

- [ ] `npm run build` succeeds locally
- [ ] `node_modules/`, `.next/`, `data/`, `.env.local` are not committed
- [ ] `netlify.toml` present with the Next.js plugin
- [ ] `AUTH_SECRET` set in the Netlify UI
- [ ] `LIPA_DATA_DIR=/tmp/lipa` set
- [ ] Homepage, dashboard, admin login and one CRUD operation verified on the live URL
- [ ] The persistence limitation is disclosed to whoever will use the site
