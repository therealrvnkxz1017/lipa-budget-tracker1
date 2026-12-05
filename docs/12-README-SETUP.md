# 12 — README AND SETUP INSTRUCTIONS
## LIPA BUDGET TRACKER — "Where Does the Money Go?"

A public transparency platform for exploring the historical budget allocations and expenditures of **Lipa City, Batangas**. Built with Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts and SQLite.

> **The platform ships completely empty.** There is no demo mode and no sample data. Every figure displayed is entered by an authorised administrator through the admin panel. Empty values render as **₱0.00** or **"No data available"**. Each record carries a `verification_status` (verified / pending / unverified) and a `source` reference.

---

## 1. What is in this package

| Path | Purpose |
|---|---|
| `app/` | All pages and API route handlers (Next.js App Router) |
| `components/` | Reusable UI, charts, query controls, admin CRUD, backup manager |
| `lib/` | Database schema and seed, query builders, entity config, auth, helpers |
| `public/` | Static assets (logos, icons) |
| `netlify.toml` | Netlify build and routing configuration |
| `vercel.json` | Vercel build, region and header configuration |
| `.env.example` | Documented environment variables |
| `package.json` | Dependencies and scripts |
| `README.md` | This guide (also present inside the ZIP) |

The ZIP does **not** contain `node_modules/`, `.next/`, `data/` or `tsconfig.tsbuildinfo`. These are generated locally on first install and first run, which keeps the archive small and guarantees a clean database.

---

## 2. Requirements

| Requirement | Version | Notes |
|---|---|---|
| Node.js | **20.x LTS or newer** | `package.json` declares `"engines": { "node": ">=20.0.0" }` |
| npm | 10.x or newer | Ships with Node 20 |
| Operating system | Windows, macOS or Linux | `better-sqlite3` ships prebuilt binaries for all three |
| Disk space | ~400 MB | Mostly `node_modules` |
| Build tools (only if no prebuilt binary) | Python 3, `make`, `g++` | Needed only when npm has to compile `better-sqlite3` from source |

Check your versions:

```bash
node -v      # must print v20.x or higher
npm -v
```

---

## 3. Quick start (5 commands)

```bash
# 1. Unzip the package
unzip lipa-budget-tracker.zip
cd lipa-budget-tracker

# 2. Install dependencies
npm install

# 3. Create your environment file
cp .env.example .env.local

# 4. Build for production
npm run build

# 5. Start the server
npm run start
```

Open **http://localhost:3000**.

On the very first request the application creates `data/lipa.db`, applies the 13-table schema, enables WAL mode and foreign keys, and inserts the single administrator account. No other rows exist.

### Development mode (hot reload)

```bash
npm run dev
```

The dev server also listens on port 3000 and reloads on file changes. Use `npm run build && npm run start` whenever you want to test the real production behaviour.

---

## 4. First login and immediate security step

| Field | Value |
|---|---|
| URL | `http://localhost:3000/admin/login` |
| Email | `admin@lipabudget.gov.ph` |
| Password | `LipaAdmin2025!` |

> **Change this password immediately after your first login.** Go to **Admin → Settings**, enter the current password, choose a new password of at least 8 characters, and save. The default credential is published in this document, so it must never be left in place on a public deployment.

The session is stored in an httpOnly cookie named `lipa_session`, signed as an HS256 JWT, and expires after 8 hours.

---

## 5. Environment variables

Copy `.env.example` to `.env.local` for local development, or paste the same keys into your hosting provider's dashboard.

| Variable | Required | Default | Description |
|---|---|---|---|
| `AUTH_SECRET` | **Yes in production** | Development fallback | Secret used to sign session JWTs. Use a long random string (32+ bytes). Changing it invalidates all existing sessions. |
| `LIPA_DATA_DIR` | No | `<project>/data` | Directory where `lipa.db` and `backups/` are written. Set this on hosts with a writable volume, e.g. `/var/data/lipa`. |
| `NODE_ENV` | No | `production` when built | Standard Node environment flag. |

Generate a strong secret:

```bash
# macOS / Linux
openssl rand -base64 48

# Windows PowerShell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Example `.env.local`:

```env
AUTH_SECRET=replace-with-the-output-of-openssl-rand-base64-48
LIPA_DATA_DIR=./data
NODE_ENV=development
```

> If `AUTH_SECRET` is missing in production the app still starts using a built-in fallback, but every deployment would share the same signing key. Always set it.

---

## 6. Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server with hot reload on port 3000 |
| `npm run build` | Compile the production build into `.next/` |
| `npm run start` | Serve the production build on port 3000 |
| `npm install` | Install dependencies |
| `npm rebuild better-sqlite3` | Recompile the native SQLite binding if it fails to load |

There is no separate lint or test script in this project; verification is done through the build and the manual/automated test suite described in deliverable 11.

---

## 7. Database

### Location

| Context | Path |
|---|---|
| Default | `<project>/data/lipa.db` |
| With `LIPA_DATA_DIR` | `$LIPA_DATA_DIR/lipa.db` |
| Backups | `<data dir>/backups/lipa-backup-<ISO timestamp>.db` |

SQLite runs in **WAL mode** with `foreign_keys = ON`. Three files may appear: `lipa.db`, `lipa.db-wal`, `lipa.db-shm`. All three belong together — copy them as a set if you move the database while the server is running, or stop the server first and copy only `lipa.db`.

### The 13 tables

`users`, `departments`, `expenditure_categories`, `budget_years`, `budget_records`, `projects`, `expenditure_records`, `financial_documents`, `budget_calendar`, `activity_logs`, `feedback`, `backups`, `reports`.

Full column definitions, keys, indexes and relationships are in **`03-DATABASE-DOCUMENTATION.md`**.

### Inspecting the database

```bash
sqlite3 data/lipa.db ".tables"
sqlite3 data/lipa.db ".schema budget_records"
sqlite3 data/lipa.db "SELECT COUNT(*) FROM budget_records;"
```

### Resetting to a clean state

```bash
# Stop the server first, then:
rm -rf data
npm run start
```

The schema and administrator account are recreated automatically. **This deletes all financial data** — take a backup from **Admin → Backup** first if you need it.

### Backup and restore from the UI

**Admin → Backup** creates a timestamped copy of the database and lists existing backups. **Restore** replaces the live database with the selected backup. Restore validates the filename and rejects path traversal.

---

## 8. Project structure

```
lipa-budget-tracker/
├── app/
│   ├── page.tsx                     Home
│   ├── dashboard/                   Public dashboard
│   ├── budget-records/              Historical allocations
│   ├── expenditures/                Expenditure breakdown
│   ├── departments/                 Department overview
│   ├── projects/                    Project monitoring
│   ├── analytics/                   Charts and comparisons
│   ├── timeline/                    Historical timeline
│   ├── documents/                   Financial documents
│   ├── reports/                     Downloadable / printable reports
│   ├── about/  faq/  feedback/      Informational and feedback pages
│   ├── admin/
│   │   ├── login/                   Unauthenticated login
│   │   └── (dashboard)/             Protected section (layout redirects to login)
│   │       ├── page.tsx             Admin dashboard
│   │       ├── budget-records/  expenditures/  departments/
│   │       ├── projects/  categories/  documents/  reports/
│   │       ├── feedback/  activity-logs/  backup/  settings/
│   └── api/
│       ├── auth/login/  auth/logout/
│       ├── admin/[entity]/  admin/[entity]/[id]/
│       ├── admin/backup/  admin/restore/  admin/settings/
│       └── feedback/
├── components/                      UI primitives, charts, tables, forms
├── lib/
│   ├── db.ts                        Schema, seed, connection singleton, logging
│   ├── queries.ts                   Aggregations and filters
│   ├── entities.ts                  Config-driven CRUD definitions
│   ├── api-helpers.ts               Auth guard, validation, responses
│   ├── auth.ts                      JWT sign/verify, cookie helpers
│   └── rate-limit.ts                In-memory fixed-window limiter
├── public/                          Static assets
├── data/                            Generated: lipa.db + backups/
├── netlify.toml
├── vercel.json
├── .env.example
└── package.json
```

---

## 9. How the main features work

### Public pages

Every public page reads from SQLite on the server and renders HTML. No client-side API key is required. Filters and search are passed as query parameters and applied with parameterised SQL. Charts are rendered with Recharts from aggregated server data.

### Admin section

`app/admin/(dashboard)/layout.tsx` calls the session verifier. If the cookie is missing, invalid or expired, the layout redirects to `/admin/login` with a `307`. Every `/api/admin/*` handler independently calls `requireAdmin()` and returns `401` when the session is absent, so the API cannot be reached by bypassing the UI.

### Config-driven CRUD

`lib/entities.ts` describes each editable entity: its table, list query, allowed fields, field types, validation rules, and whether it has an `updated_at` column. The generic route handlers in `app/api/admin/[entity]/route.ts` and `[entity]/[id]/route.ts` use that configuration, so adding a field means editing one config object rather than writing new endpoints.

### Validation

`validatePayload()` in `lib/api-helpers.ts` enforces required fields, types, numeric ranges, enum allow-lists, and `select` option values. Invalid input returns `400` with a specific message, for example:

```json
{ "error": "Verification Status must be one of: verified, pending, unverified." }
```

### Rate limiting

`lib/rate-limit.ts` implements a dependency-free fixed-window limiter keyed by client IP and scope. Login allows 8 attempts per 10 minutes and returns `429` with a `Retry-After` header; feedback allows 5 submissions per hour. Because the store is in memory, limits reset when the process restarts and are per-instance on multi-instance hosts.

### Financial calculations

- `Remaining = Allocated − Expenditure`
- `Utilization = (Expenditure ÷ Allocated) × 100`
- `Budget Difference = Allocated − Expenditure`
- `Annual Budget Change = Current − Previous`
- `Growth Rate = ((Current − Previous) ÷ Previous) × 100`

All divisions are zero-safe: a zero allocation yields 0% utilisation rather than `NaN` or `Infinity`.

### Exports

CSV export writes a UTF-8 BOM followed by a header row and escaped values. Excel export produces an `.xls` HTML table. Print/PDF export uses a dedicated `@media print` stylesheet that hides navigation and keeps tables intact.

---

## 10. Deploying

The application is a single-tier Next.js server with an embedded SQLite database. It needs a **Node.js runtime** and a **persistent writable filesystem**. That combination determines which hosts work.

| Host | Works? | Why |
|---|---|---|
| VPS / dedicated server / Docker | **Yes** | Full Node.js and a real disk |
| Render / Railway / Fly.io with a mounted volume | **Yes** | Node.js plus persistent volume; set `LIPA_DATA_DIR` to the mount path |
| Netlify | **Partial** | Pages and APIs deploy, but SQLite writes do not survive; migrate to Turso/Postgres for real persistence |
| Vercel | **Partial** | Same serverless filesystem limitation as Netlify |
| InfinityFree | **No** | PHP 8.3 only, no Node.js runtime; a PHP + MySQL rebuild is required |

Step-by-step guides:

- **`04-DEPLOY-NETLIFY.md`** — `netlify.toml` walkthrough, environment variables, persistence options, Turso migration
- **`05-DEPLOY-VERCEL.md`** — `vercel.json` walkthrough, project import, environment variables, Render/Railway/Fly alternative, Turso migration
- **`06-INFINITYFREE-COMPATIBILITY.md`** — compatibility verdict, architectural reasons, three options, and a complete PHP + MySQL migration tutorial

### Minimal VPS deployment

```bash
# On the server
git clone <your-repo> lipa && cd lipa
npm ci
printf 'AUTH_SECRET=%s\nLIPA_DATA_DIR=/var/lib/lipa\n' "$(openssl rand -base64 48)" > .env.production
sudo mkdir -p /var/lib/lipa && sudo chown "$USER" /var/lib/lipa
npm run build
npm run start          # put behind nginx/Caddy and a process manager
```

Use `pm2`, `systemd` or Docker to keep the process alive, and terminate TLS at a reverse proxy.

---

## 11. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Cannot find module '../server/require-hook'` | Corrupt or partially installed `node_modules` | `rm -rf node_modules package-lock.json && npm install` |
| `Could not locate the bindings file ... better_sqlite3.node` | Native module not built for this Node version | `npm rebuild better-sqlite3`; if it still fails, install Python 3, `make` and `g++`, then reinstall |
| `SQLITE_CANTOPEN` or `EACCES` on `data/lipa.db` | Directory not writable | `mkdir -p data && chmod u+w data`, or point `LIPA_DATA_DIR` at a writable path |
| Login succeeds then immediately logs out | `AUTH_SECRET` differs between instances, or cookies blocked | Set one fixed `AUTH_SECRET`; ensure the site is served over HTTPS and cookies are allowed |
| `429 Too Many Requests` on login | Rate limit triggered (8 per 10 min) | Wait for the `Retry-After` period, or restart the server to clear the in-memory store |
| Data disappears after redeploy on Netlify/Vercel | Ephemeral serverless filesystem | Migrate to Turso/Postgres or host on a VPS with a volume (see docs 04/05) |
| Charts render empty | No data for the selected year | Add budget and expenditure records for that fiscal year in the admin panel |
| Build fails with type errors | Edited TypeScript without matching types | Run `npm run build` to see the file and line; the project uses `strict: false` but still type-checks |
| Port 3000 already in use | Another process is listening | `npm run start -- -p 3001` or stop the other process |

---

## 12. Security checklist before going live

- [ ] Change the default administrator password
- [ ] Set a unique `AUTH_SECRET` (32+ random bytes)
- [ ] Serve over HTTPS so the session cookie is sent securely
- [ ] Confirm `/admin` redirects to `/admin/login` in a private window
- [ ] Confirm `/api/admin/budget-records` returns `401` without a session
- [ ] Remove or rotate any test data entered during setup
- [ ] Take an initial backup from **Admin → Backup**
- [ ] Restrict filesystem permissions on the data directory
- [ ] Keep Node.js and dependencies patched (`npm audit`, `npm update`)

---

## 13. Where to read more

| Document | Contents |
|---|---|
| `01-SYSTEM-ANALYSIS.md` | Architecture, pages, components, dependencies, defect register |
| `02-FEATURE-AUDIT-40.md` | All 40 proposed features with implementation status |
| `03-DATABASE-DOCUMENTATION.md` | Every table, column, key, index and relationship |
| `04-DEPLOY-NETLIFY.md` | Netlify deployment tutorial |
| `05-DEPLOY-VERCEL.md` | Vercel deployment tutorial |
| `06-INFINITYFREE-COMPATIBILITY.md` | InfinityFree verdict and PHP migration plan |
| `07-CHAPTER-3.2.1-FLOWCHART.md` | System flowchart with Mermaid source |
| `08-CHAPTER-3.2.2-PSEUDOCODE.md` | Language-independent pseudocode for all procedures |
| `09-CHAPTER-3.2.3-ERD.md` | Crow's Foot ERD with Mermaid source |
| `10-CHAPTER-3.2.4-UML-USECASE.md` | Use case diagram with Mermaid and PlantUML source |
| `11-TESTING-REPORT.md` | 62 executed test cases with observed results |

---

## 14. License and attribution

This project was built for academic and public-transparency purposes for Lipa City, Batangas. Third-party libraries retain their own licenses: Next.js and React (MIT), Tailwind CSS (MIT), Recharts (MIT), lucide-react (ISC), better-sqlite3 (MIT), bcryptjs (MIT), jose (MIT).
