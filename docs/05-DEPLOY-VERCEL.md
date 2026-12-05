# 5. Deploying LIPA BUDGET TRACKER on Vercel

This guide takes you from a folder on your computer to a live `*.vercel.app` URL. It assumes you have never deployed anything before. Every command is written exactly as you should type it, and every configuration file mentioned already exists in the project.

> **Read Section 5.1 before you start.** Vercel can host this application, but it cannot store your SQLite database permanently. If you skip that section you will deploy successfully, log in, add a budget record — and find it gone the next day. That is a platform limitation, not a bug in the code.

---

## 5.1 Read this first — what will and will not work

The LIPA BUDGET TRACKER is a **single-tier Next.js 14 application with an embedded SQLite database** (`better-sqlite3`). It expects three things from its host:

| Requirement | Why the app needs it | Does Vercel provide it? |
|---|---|---|
| Node.js 20 runtime | Next.js server rendering and API routes | ✅ Yes |
| A **writable** filesystem | SQLite must create `lipa.db` and write to it | ⚠️ Only `/tmp`, which is writable |
| A **persistent** filesystem | The database file must survive between requests and deployments | ❌ **No** — `/tmp` is per-instance and wiped |
| Long-lived process | SQLite keeps an open file handle and a WAL journal | ❌ No — functions are frozen/terminated |

So the honest capability matrix for a plain Vercel deployment is:

| Capability | Works on Vercel? | Notes |
|---|---|---|
| Public pages (Home, About, FAQ, Departments, Projects, Documents, Timeline, Analytics, Reports) | ✅ Yes | Read-only rendering works |
| Admin login (JWT in httpOnly cookie) | ✅ Yes | Requires `AUTH_SECRET` |
| Admin CRUD (create/edit/delete records) | ⚠️ Works **within a single warm instance**, then data is lost | Writes go to `/tmp` |
| Backup / restore | ⚠️ Same limitation | Backups land in `/tmp` |
| Data surviving a redeploy or a cold start | ❌ **No** | `/tmp` is discarded |
| Multiple concurrent users seeing the same data | ❌ **No** | Each function instance gets its own `/tmp` |

**Bottom line:** Vercel is an excellent host for the *frontend and the API layer*, but for a real budget system where records must persist, you must either (a) move the database off the serverless filesystem, or (b) host the app on a machine with a disk. Sections 5.9 and 5.10 give you both paths.

If you only need a **demo** or a **marking/showcase deployment** where you will re-seed data before demonstrating, the plain Vercel deployment in Sections 5.2–5.8 is perfectly adequate and takes about ten minutes.

---

## 5.2 What you need before starting

1. **Node.js 20 or newer** on your computer. Check with:
   ```bash
   node -v
   ```
   If it prints `v20.x.x` or higher you are fine. Otherwise install from <https://nodejs.org>.
2. **A GitHub account** — <https://github.com/join>. Vercel deploys from a Git repository.
3. **A Vercel account** — <https://vercel.com/signup>. Sign up with "Continue with GitHub"; it saves a step later.
4. **Git** installed. Check with `git --version`.
5. The project folder, which contains `package.json`, `vercel.json`, `next.config.mjs` and `.env.example`.

---

## 5.3 Step 1 — test the project locally first

Never deploy something you have not run. In a terminal, from the project folder:

```bash
npm install --no-audit --no-fund
```

If npm prints a warning about install scripts being blocked (this happens with newer npm versions and `better-sqlite3`), approve and rebuild:

```bash
npm install-scripts approve better-sqlite3
npm rebuild better-sqlite3
```

Then build for production:

```bash
npm run build
```

You should see:

```
✓ Compiled successfully
✓ Generating static pages (35/35)
```

Now start the production server:

```bash
npm start
```

Open <http://localhost:3000>. You should see the Liquid Glass home page. Go to <http://localhost:3000/admin/login> and sign in with the administrator account. If that works locally, the code is sound and any deployment problem is configuration, not code.

Press `Ctrl+C` to stop the server.

---

## 5.4 Step 2 — push the project to GitHub

Vercel needs a repository to watch. From the project folder:

```bash
git init
git add .
git commit -m "LIPA Budget Tracker - initial commit"
```

Create an empty repository on GitHub (click **New repository**, name it `lipa-budget-tracker`, do **not** add a README), then connect and push:

```bash
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/lipa-budget-tracker.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username.

**Before you push, confirm the database and secrets are not included.** The project ships with a `.gitignore` that excludes them. Verify with:

```bash
git status --short
```

You should **not** see `data/`, `node_modules/`, `.next/`, or `.env.local` in the list. If you do, add them to `.gitignore` and run `git rm -r --cached data node_modules .next` before committing again.

> **Why this matters:** committing `data/lipa.db` would publish your administrator password hash to a public repository. The hash is bcrypt and hard to crack, but it should never leave your machine.

---

## 5.5 Step 3 — understand the Vercel configuration file

The project already contains `vercel.json` at its root:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm install --no-audit --no-fund",
  "regions": ["sin1"],
  "functions": {
    "app/api/**/*.ts": { "maxDuration": 30 }
  },
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "SAMEORIGIN" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}
```

Line by line:

- **`framework: "nextjs"`** — tells Vercel to use its built-in Next.js builder. It auto-detects the App Router, server components and route handlers. You do not need to configure output directories.
- **`buildCommand`** — the exact command Vercel runs. It is the same one you ran locally, so a local success predicts a remote success.
- **`installCommand`** — `--no-audit --no-fund` simply makes installs faster and quieter; it does not change what is installed.
- **`regions: ["sin1"]`** — Singapore. Choose the region closest to your users. For a Philippine local-government system, Singapore gives the lowest latency. Other useful codes: `hnd1` (Tokyo), `iad1` (Washington DC), `fra1` (Frankfurt). You may list several.
- **`functions.maxDuration: 30`** — API routes may run for up to 30 seconds. The heaviest endpoint is `/api/admin/restore`, which copies a database file; 30 s is generous. On the Hobby plan the maximum allowed is 60 s for Node functions, so 30 is safe.
- **`headers`** — three security headers applied to every response:
  - `X-Content-Type-Options: nosniff` stops browsers from guessing a file's type (blocks a class of script-injection attacks).
  - `X-Frame-Options: SAMEORIGIN` stops other sites embedding your admin pages in an iframe (clickjacking).
  - `Referrer-Policy: strict-origin-when-cross-origin` avoids leaking full URLs to third parties.

You do not need to edit this file to deploy. If you change region, change only the `regions` array.

---

## 5.6 Step 4 — import the project into Vercel

1. Go to <https://vercel.com/new>.
2. Under **Import Git Repository**, find `lipa-budget-tracker` and click **Import**. (If you do not see it, click **Adjust GitHub App Permissions** and grant access to the repository.)
3. On the configuration screen Vercel will show:
   - **Framework Preset:** `Next.js` — detected automatically, leave it.
   - **Root Directory:** `./` — leave it, unless you put the project inside a subfolder of the repo.
   - **Build and Output Settings:** leave everything on the default. `vercel.json` already supplies the build and install commands.
4. **Do not click Deploy yet.** Open **Environment Variables** first — the next step.

---

## 5.7 Step 5 — set environment variables

Still on the import screen, expand **Environment Variables** and add these two entries. Apply each to **Production, Preview and Development**.

### `AUTH_SECRET` (required)

This signs the administrator session cookie. Without it the app falls back to a development secret, which means anyone who reads the source could forge an admin session.

Generate a strong value **on your own computer**:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

It prints a 96-character hex string. Copy it and paste it as the value of `AUTH_SECRET`. Do not reuse the example value from `.env.example`, and never commit the real value to Git.

### `LIPA_DATA_DIR` (required on Vercel)

Set it to:

```
/tmp/lipa
```

This is the only writable path on a Vercel function. The application reads this variable in `lib/db.ts` and creates the database there instead of in the read-only project directory. Without it, the first database write throws `EROFS: read-only file system` or `SQLITE_CANTOPEN`.

Remember from Section 5.1: `/tmp` is **ephemeral**. This variable makes the app *run*; it does not make the data *persist*.

Click **Deploy**. The first build takes two to four minutes. `better-sqlite3` is a native module and Vercel compiles it during install; that is normal and expected.

---

## 5.8 Step 6 — verify the deployment

When the build finishes, Vercel shows a URL like `https://lipa-budget-tracker-abc123.vercel.app`. Open it and check each item:

1. **Home page loads** with the glass panels, the hero, and the statistics cards.
2. **Navigation works** — click Departments, Projects, Documents, Timeline, Analytics, Reports, About, FAQ. Every page should render without a 500 error.
3. **Admin login** — go to `/admin/login`, sign in. You should land on `/admin`.
4. **Create a record** — go to Budget Records, add one, confirm it appears in the table.
5. **Confirm the ephemeral behaviour** — this is the important test. Wait for the function to go cold (or redeploy), then reload the Budget Records page. The record you created will be gone. **That is expected on plain Vercel** and confirms Section 5.1.

You can also verify the API from a terminal:

```bash
# Should return 200 and JSON
curl -i https://YOUR-APP.vercel.app/api/budget-records

# Should return 401 when not signed in (correct behaviour)
curl -i -X POST https://YOUR-APP.vercel.app/api/budget-records \
  -H "Content-Type: application/json" -d '{}'
```

And confirm the security headers are present:

```bash
curl -sI https://YOUR-APP.vercel.app | grep -i -E "x-frame|x-content|referrer"
```

You should see all three.

---

## 5.9 Option A — keep SQLite, move to a host with a disk

If you want the current codebase unchanged and data that survives restarts, use a host that gives you a real filesystem and a long-running Node process. Vercel is not that host.

### Render

1. Push the project to GitHub (Section 5.4).
2. On <https://render.com> choose **New → Web Service**, connect the repository.
3. Settings:
   - **Environment:** Node
   - **Build Command:** `npm install --no-audit --no-fund && npm run build`
   - **Start Command:** `npm start`
   - **Instance type:** any paid instance (free instances sleep and lose disk)
4. Add a **Disk**: name `lipa-data`, mount path `/var/data`, size 1 GB.
5. Environment variables: `AUTH_SECRET=<your secret>`, `LIPA_DATA_DIR=/var/data`.
6. Deploy. The database now lives on the mounted disk and survives restarts and redeploys.

### Railway / Fly.io

Both offer persistent volumes. The pattern is identical: mount a volume, set `LIPA_DATA_DIR` to the mount path, run `npm run build` then `npm start`. On Fly.io add to `fly.toml`:

```toml
[mounts]
  source = "lipa_data"
  destination = "/data"
```

and set `LIPA_DATA_DIR=/data`.

### VPS (DigitalOcean, Linode, AWS Lightsail, or school server)

```bash
# on the server, with Node 20 installed
git clone https://github.com/YOUR-USERNAME/lipa-budget-tracker.git
cd lipa-budget-tracker
npm install --no-audit --no-fund
npm run build
export AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")"
export LIPA_DATA_DIR=/var/lib/lipa
sudo mkdir -p /var/lib/lipa && sudo chown $USER /var/lib/lipa
npm start
```

Put Nginx in front of port 3000 and run the process under `systemd` or `pm2` so it restarts after a reboot. This is the only option that needs zero code changes and gives full persistence.

---

## 5.10 Option B — migrate SQLite to Turso (true serverless persistence)

If you specifically want to stay on Vercel, move the database to **Turso**, a hosted libSQL service that speaks the SQLite dialect. Your SQL stays almost identical; only the driver changes.

**Step 1 — create the database**

```bash
# install the Turso CLI (macOS/Linux)
curl -sSfL https://get.tur.so/install.sh | bash

turso auth signup
turso db create lipa-budget
turso db show lipa-budget --url          # prints libsql://lipa-budget-....turso.io
turso db tokens create lipa-budget       # prints the auth token
```

**Step 2 — install the client**

```bash
npm install @libsql/client
npm uninstall better-sqlite3
```

**Step 3 — replace the driver in `lib/db.ts`**

The current file opens a local file:

```ts
import Database from 'better-sqlite3';
const db = new Database(DB_PATH);
```

Replace it with the libSQL client, which works over HTTPS:

```ts
import { createClient } from '@libsql/client';
const db = createClient({
  url: process.env.TURSO_DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN!,
});
```

**Step 4 — convert the query calls**

`better-sqlite3` is synchronous (`.prepare(sql).all()`, `.get()`, `.run()`); libSQL is asynchronous (`await db.execute({ sql, args })`). Every function in `lib/queries.ts` and every API route that touches the database must become `async` and `await` its queries. This is the real work of the migration — roughly 570 lines in `lib/queries.ts` plus the eight route handlers.

**Step 5 — create the schema in Turso**

Run the `CREATE TABLE` statements from `lib/db.ts` once against Turso:

```bash
turso db shell lipa-budget < schema.sql
```

**Step 6 — set Vercel environment variables**

```
TURSO_DATABASE_URL=libsql://lipa-budget-....turso.io
TURSO_AUTH_TOKEN=<token from step 1>
AUTH_SECRET=<your secret>
```

Remove `LIPA_DATA_DIR`. Redeploy. Data now persists across cold starts, redeploys and multiple instances.

**Step 7 — handle backups**

The existing backup feature copies a local file. With Turso, replace it with `turso db dump lipa-budget > backup.sql` run from a scheduled job, or use Turso's built-in point-in-time recovery.

> **Effort estimate:** Option B is a half-day to a full-day of careful work for an experienced developer, mostly mechanical `await` insertion plus testing. Do not attempt it the night before a defence.

---

## 5.11 Routing and redirects

The App Router handles routing through the filesystem, so no redirect rules are needed for normal navigation. Two behaviours are worth knowing:

- **`/admin/*` is protected server-side.** `app/admin/(dashboard)/layout.tsx` reads the `lipa_session` cookie and redirects to `/admin/login` when it is missing or invalid. Unauthenticated requests to `/admin` return HTTP 307 to the login page — this was verified with `curl`.
- **API routes return JSON errors, not redirects.** An unauthenticated `POST /api/budget-records` returns `401 {"error":"Unauthorized"}`, which is the correct behaviour for a fetch call.

If you later add a custom domain, Vercel handles the TLS certificate automatically under **Settings → Domains**. Add the domain, then point your DNS `A`/`CNAME` records as Vercel instructs. No application change is required.

---

## 5.12 Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build fails: `Could not locate the bindings file ... better_sqlite3.node` | Native module was not compiled during install | In Vercel **Settings → General**, ensure the install command is `npm install --no-audit --no-fund` (not `npm ci --ignore-scripts`). Redeploy with **Clear build cache**. |
| Runtime error `EROFS: read-only file system` | `LIPA_DATA_DIR` not set | Add `LIPA_DATA_DIR=/tmp/lipa` to Environment Variables and redeploy. |
| Runtime error `SQLITE_CANTOPEN` | Directory does not exist or is not writable | Use exactly `/tmp/lipa`; the app creates the folder itself. |
| Login succeeds but you are bounced back to the login page | `AUTH_SECRET` differs between deployments, invalidating the cookie | Set one fixed `AUTH_SECRET` for Production and Preview, then sign in again. |
| Data disappears after a while | Expected — `/tmp` is ephemeral | Use Section 5.9 or 5.10. |
| `401 Unauthorized` from an API call in the browser console | Session cookie missing or expired (8-hour lifetime) | Sign in again at `/admin/login`. |
| 500 on `/analytics` or `/reports` | Database empty, an aggregate query returned no rows | Seed at least one budget year and one record, or check the function logs. |
| Function timeout on `/api/admin/restore` | Very large database file | Raise `maxDuration` in `vercel.json` (Hobby max 60 s) or restore locally. |
| Fonts or icons look wrong | Icons come from `lucide-react` (bundled); fonts are system fonts | Hard-refresh the page (`Ctrl+Shift+R`). |

Vercel's **Deployments → Functions** tab shows live logs for each API route. That is the first place to look for any 500 error.

---

## 5.13 Deployment checklist

- [ ] `npm run build` passes locally with no type errors
- [ ] `npm start` serves the site correctly on `localhost:3000`
- [ ] Administrator login works locally
- [ ] `data/`, `node_modules/`, `.next/`, `.env.local` are **not** committed to Git
- [ ] `vercel.json` exists at the repository root
- [ ] `AUTH_SECRET` generated with `crypto.randomBytes(48)` and stored only in Vercel
- [ ] `LIPA_DATA_DIR=/tmp/lipa` set for Production, Preview and Development
- [ ] Deployment succeeds and the home page loads
- [ ] All nine public pages render
- [ ] Admin login succeeds on the deployed URL
- [ ] Creating a record works within one instance
- [ ] Security headers present (`curl -sI` shows all three)
- [ ] You have read Section 5.1 and understand that data does **not** persist on plain Vercel
- [ ] If persistence is required, Option A (disk host) or Option B (Turso) has been chosen

---

**Related documents**

- `01-SYSTEM-ANALYSIS.md` — architecture and why SQLite constrains hosting
- `03-DATABASE-DOCUMENTATION.md` — schema you would recreate in Turso
- `04-DEPLOY-NETLIFY.md` — the same deployment on Netlify
- `06-INFINITYFREE-COMPATIBILITY.md` — why shared PHP hosting cannot run this stack
