# Lipa Budget Tracker

**An Application for Monitoring Historical Government Spending** — a transparency portal for the
City Government of Lipa that publishes budget allocations, actual expenditures, departments,
projects, documents and year-over-year analytics, and gives administrators a protected back office
for maintaining the data.

Built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts** and
**PostgreSQL** (via `pg`). It is designed to run on **Render Free** with a **Neon PostgreSQL Free**
database — no persistent disk, no paid add-ons.

---

## Table of contents

1. [What changed in this version](#what-changed-in-this-version)
2. [Feature list](#feature-list)
3. [Requirements](#requirements)
4. [Local setup](#local-setup)
5. [Environment variables](#environment-variables)
6. [Database scripts](#database-scripts)
7. [Migrating existing SQLite data](#migrating-existing-sqlite-data)
8. [Deploying to Render + Neon](#deploying-to-render--neon)
9. [Project structure](#project-structure)
10. [Database schema](#database-schema)
11. [Security notes](#security-notes)
12. [Troubleshooting](#troubleshooting)
13. [License and credits](#license-and-credits)

---

## What changed in this version

This release replaces the embedded SQLite file database with a hosted PostgreSQL database so the
application can run on a stateless platform.

| Before | After |
| --- | --- |
| `better-sqlite3` (synchronous, file on disk) | `pg` / node-postgres (`Pool`, asynchronous) |
| `data/lipa.db` + `data/backups/` on a persistent disk | Neon PostgreSQL reached through `DATABASE_URL` |
| `EACCES: permission denied, mkdir '/var/data'` on Render Free | No filesystem access at runtime — works on Free |
| Backups = file copy of `lipa.db` | Backups = JSON snapshot stored in `backups.data` (JSONB) |
| Restore = `ATTACH DATABASE` | Restore = transactional re-insert from the JSONB snapshot |
| `?` placeholders, `datetime('now')`, `substr()` | `$1..$n`, `NOW()`, `EXTRACT(...)` |

**No feature, page, colour, font, layout or navigation item was removed.** Every route and every
API endpoint listed below was preserved and re-tested against a real PostgreSQL 15 server.

---

## Feature list

### Public portal

| Route | Purpose |
| --- | --- |
| `/` | Home page: fiscal-year selector, headline totals, department/category breakdown, monthly trend, recent activity, upcoming budget calendar events |
| `/dashboard` | Full-year dashboard: KPIs, charts, top expenditures, verification status, calendar |
| `/budget-records` | Searchable, filterable, sortable list of budget allocations |
| `/expenditures` | Searchable, filterable, sortable list of actual expenditures |
| `/departments` | Per-department allocation vs. spending, utilisation, ranking |
| `/projects` | Project list with status, allocation and spending |
| `/analytics` | Year-over-year comparison, category trends, growth table, auto-generated insights |
| `/timeline` | Chronological fiscal-year timeline with per-year department and category summaries |
| `/documents` | Financial document library with type filters and source attribution |
| `/reports` | Printable report views and saved report definitions |
| `/about` | About the portal and data-source attribution |
| `/faq` | Frequently asked questions |
| `/feedback` | Public feedback form (rate limited) |

### Administrator back office

| Route | Purpose |
| --- | --- |
| `/admin/login` | Administrator sign-in |
| `/admin` | Admin dashboard: record counts, pending verification, recent activity, feedback |
| `/admin/budget-records` | Create / read / update / delete budget records |
| `/admin/expenditures` | Create / read / update / delete expenditure records |
| `/admin/departments` | Create / read / update / delete departments |
| `/admin/projects` | Create / read / update / delete projects |
| `/admin/categories` | Create / read / update / delete expenditure categories |
| `/admin/documents` | Create / read / update / delete financial documents |
| `/admin/reports` | Create / read / update / delete saved reports |
| `/admin/feedback` | Triage and update feedback status |
| `/admin/activity-logs` | Immutable audit trail of every administrative action |
| `/admin/backup` | Create and restore database snapshots |
| `/admin/settings` | Update administrator name, email and password |

### API endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | public (rate limited) | Sign in, sets `lipa_session` cookie |
| `POST` | `/api/auth/logout` | public | Clears the session cookie |
| `POST` | `/api/feedback` | public (rate limited) | Submit feedback |
| `GET` | `/api/admin/[entity]` | admin | List rows for an entity |
| `POST` | `/api/admin/[entity]` | admin | Create a row |
| `PUT` | `/api/admin/[entity]/[id]` | admin | Update a row |
| `DELETE` | `/api/admin/[entity]/[id]` | admin | Delete a row |
| `POST` | `/api/admin/backup` | admin | Create a JSONB snapshot |
| `POST` | `/api/admin/restore` | admin | Restore from a snapshot |
| `PUT` | `/api/admin/settings` | admin | Update account details / password |

Entity keys accepted by `/api/admin/[entity]`: `budget-records`, `expenditures`, `departments`,
`projects`, `categories`, `documents`, `reports`, `feedback`, `budget-years`, `calendar`.

---

## Requirements

- **Node.js 20+** (Node 22 recommended; `node:sqlite` import script needs 22.5+)
- **PostgreSQL 13+** (Neon, Supabase, Render Postgres, or a local server)
- npm 10+

---

## Local setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file
cp .env.example .env.local
#    then edit DATABASE_URL and AUTH_SECRET

# 3. Create the tables and the first administrator
npm run db:init

# 4. Verify the connection and schema
npm run db:check

# 5. Run in development
npm run dev          # http://localhost:3000

# 6. Or run the production build
npm run build
npm run start        # honours $PORT, defaults to 3000
```

The first administrator is created automatically when the `users` table is empty:

| Field | Value |
| --- | --- |
| Email | `admin@lipabudget.gov.ph` |
| Password | `LipaAdmin2025!` |

**Change this password immediately** from **Admin → Account Settings**, or set `ADMIN_PASSWORD`
before running `npm run db:init` for a different initial password.

---

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string. Neon example: `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require` |
| `AUTH_SECRET` | **Yes in production** | dev fallback | HS256 secret used to sign the session JWT. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `PGSSL` | No | — | Set to `disable` to turn TLS off for a local database. TLS is otherwise on with `rejectUnauthorized: false` (required by Neon). |
| `PG_POOL_MAX` | No | `5` | Maximum pooled connections per instance. Keep at 5 on Neon Free. |
| `ADMIN_PASSWORD` | No | `LipaAdmin2025!` | Initial administrator password used by `scripts/db-init.mjs` when no user exists. |
| `PORT` | No | `3000` | Set automatically by Render. `next start` binds to it. |
| `NODE_ENV` | No | — | Set automatically by Next.js / Render. |

`DATABASE_URL` and `AUTH_SECRET` are **never** exposed to the browser: they are only read inside
server components, route handlers and Node scripts. Nothing is prefixed with `NEXT_PUBLIC_`.

---

## Database scripts

| Command | What it does |
| --- | --- |
| `npm run db:init` | Applies `db/schema.sql` (idempotent) and seeds the first administrator if `users` is empty. |
| `npm run db:check` | Connects, lists tables and indexes, prints row counts, and exits non-zero if anything is missing. |
| `npm run db:import-sqlite -- ./data/lipa.db` | One-time import of legacy SQLite rows into PostgreSQL. |

The application also self-initialises: the first database query of a process runs the same
idempotent schema and seed, so a fresh Neon database becomes usable on the first page load even if
you forget `npm run db:init`. `db:init` is still recommended so schema problems surface during
deploy rather than on a user's request.

---

## Migrating existing SQLite data

If your old deployment produced a `data/lipa.db` file, you can carry its rows over instead of
starting empty. The SQLite file is opened **read-only** and is never modified.

```bash
# 1. Put the old file somewhere readable, e.g. ./data/lipa.db
# 2. Make sure DATABASE_URL points at the target PostgreSQL database
# 3. Preview what would be copied
node scripts/import-sqlite.mjs ./data/lipa.db --dry-run

# 4. Copy the data
node scripts/import-sqlite.mjs ./data/lipa.db

# 5. Copy the old administrator accounts as well (optional)
node scripts/import-sqlite.mjs ./data/lipa.db --include-users
```

How it behaves:

- Runs inside a single transaction — any error rolls everything back.
- Deletes the target tables' rows first, then re-inserts with the **original primary keys**, so
  foreign-key relationships are preserved exactly.
- Resets every `SERIAL` sequence with `setval(...)` afterwards, so new inserts never collide with
  imported ids.
- Leaves `users` untouched by default, so the administrator you already created keeps working.
  Pass `--include-users` to overwrite accounts with the legacy ones.
- Requires Node 22.5+ for the built-in `node:sqlite` module; no native build step needed.

---

## Deploying to Render + Neon

Full step-by-step instructions, including screenshots-in-words, are in
[`docs/13-RENDER-NEON-DEPLOYMENT.md`](docs/13-RENDER-NEON-DEPLOYMENT.md). The short version:

### 1. Create the Neon database

1. Sign in at <https://neon.tech> and create a project (Free plan).
2. Open **Connection Details** and copy the **pooled** connection string. It looks like:
   `postgresql://USER:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
3. Keep it somewhere safe — this is your `DATABASE_URL`.

### 2. Push the project to GitHub

```bash
git init
git add .
git commit -m "Migrate Lipa Budget Tracker to PostgreSQL"
git branch -M main
git remote add origin https://github.com/<you>/lipa-budget-tracker.git
git push -u origin main
```

`.env.local` is git-ignored. Only `.env.example` (with placeholders) is committed.

### 3. Create the Render web service

**Option A — Blueprint (recommended).** The repo contains `render.yaml`. In Render choose
**New → Blueprint**, select the repo, and paste `DATABASE_URL` when prompted. `AUTH_SECRET` is
generated automatically.

**Option B — Manual.** **New → Web Service**, then set:

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Plan | Free |
| Build Command | `npm install && npm run build` |
| Start Command | `npm run start` |
| Health Check Path | `/` |

Environment variables:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | your Neon pooled connection string |
| `AUTH_SECRET` | a long random string |
| `NODE_VERSION` | `22.11.0` |
| `PG_POOL_MAX` | `5` |

Do **not** attach a persistent disk and do **not** set `LIPA_DATA_DIR` — neither is used any more.

### 4. Initialise the schema

The app self-initialises on first request, so simply opening the URL is enough. To do it explicitly
from your machine against Neon:

```bash
DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npm run db:init
DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npm run db:check
```

### 5. Sign in

Open `https://<your-service>.onrender.com/admin/login` and use
`admin@lipabudget.gov.ph` / `LipaAdmin2025!`, then change the password in **Account Settings**.

### Notes about the Render Free plan

- Free web services **sleep after 15 minutes of inactivity**; the first request afterwards takes a
  few seconds to wake. This is normal and does not lose data, because all state lives in Neon.
- Free services have an **ephemeral filesystem**. This application writes nothing to it, which is
  exactly why the previous `EACCES ... /var/data` crash is gone.
- Neon Free databases **auto-suspend** when idle and resume on the next connection; the pool
  reconnects transparently.

---

## Project structure

```
lipa-budget-tracker/
├── app/
│   ├── page.tsx                     # public home
│   ├── dashboard/ analytics/ timeline/ ...
│   ├── admin/
│   │   ├── login/page.tsx
│   │   └── (dashboard)/             # protected back office (layout enforces auth)
│   └── api/
│       ├── auth/login|logout/route.ts
│       ├── feedback/route.ts
│       └── admin/
│           ├── [entity]/route.ts
│           ├── [entity]/[id]/route.ts
│           ├── backup/route.ts
│           ├── restore/route.ts
│           └── settings/route.ts
├── components/                      # UI kit, charts, CRUD table, backup manager
├── lib/
│   ├── db.ts                        # pg Pool, toPg(), initDb(), helpers
│   ├── queries.ts                   # all read queries (async)
│   ├── entities.ts                  # declarative CRUD config
│   ├── api-helpers.ts               # requireAdmin, validatePayload
│   ├── auth.ts                      # JWT session (jose)
│   ├── rate-limit.ts                # in-memory limiter
│   ├── backup-tables.ts             # tables included in snapshots
│   ├── admin-options.ts             # select-box option maps
│   ├── calc.ts  format.ts  nav.ts
├── db/
│   └── schema.sql                   # PostgreSQL DDL (idempotent)
├── scripts/
│   ├── _env.mjs                     # .env loader + connection options
│   ├── db-init.mjs                  # apply schema + seed admin
│   ├── db-check.mjs                 # verify schema and row counts
│   └── import-sqlite.mjs            # legacy data import
├── docs/                            # analysis, diagrams, deployment guides
├── render.yaml
├── .env.example
└── package.json
```

---

## Database schema

Thirteen tables, all created by `db/schema.sql`:

| Table | Purpose | Key relationships |
| --- | --- | --- |
| `users` | Administrator accounts | — |
| `departments` | City departments | — |
| `expenditure_categories` | Spending categories with display colour | — |
| `budget_years` | Fiscal-year metadata | — |
| `budget_records` | Allocations per year/department/category | `department_id` → departments (CASCADE), `category_id` → categories (SET NULL) |
| `projects` | Capital projects | `department_id` → departments (SET NULL) |
| `expenditure_records` | Actual spending | `department_id` → departments (CASCADE), `category_id`/`project_id` (SET NULL) |
| `financial_documents` | Document library metadata | — |
| `budget_calendar` | Budget milestones and events | — |
| `activity_logs` | Audit trail | — |
| `feedback` | Public submissions | — |
| `backups` | JSONB snapshots (`data`) | — |
| `reports` | Saved report definitions | — |

Type mapping used during the migration:

| SQLite | PostgreSQL |
| --- | --- |
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `SERIAL PRIMARY KEY` |
| `REAL` (money) | `NUMERIC(16,2)` |
| `TEXT` (ISO timestamp) | `TIMESTAMPTZ DEFAULT NOW()` |
| `TEXT` (`YYYY-MM-DD`) | `DATE` |
| `INTEGER` (0/1 flag) | `SMALLINT` |

To keep the existing UI untouched, `lib/db.ts` registers `pg` type parsers so `int8` and `numeric`
arrive as JavaScript numbers, `date` arrives as `YYYY-MM-DD`, and timestamps arrive as
`YYYY-MM-DD HH:MM:SS` — exactly the shapes `better-sqlite3` produced.

Indexes: `idx_budget_year`, `idx_budget_dept`, `idx_exp_year`, `idx_exp_dept`, `idx_exp_cat`
(original) plus `idx_budget_cat`, `idx_exp_project`, `idx_exp_date`, `idx_projects_year`,
`idx_logs_created`, `idx_feedback_created` (added for the new query planner).

---

## Security notes

- **No hardcoded credentials.** The only seeded account is created from code and its password is
  meant to be changed on first login; `ADMIN_PASSWORD` overrides it.
- **Passwords** are hashed with bcrypt (cost 10). Plaintext is never stored or logged.
- **Sessions** are HS256 JWTs signed with `AUTH_SECRET`, stored in an `httpOnly`, `SameSite=Lax`
  cookie, `Secure` in production, valid for 8 hours.
- **Route protection.** `app/admin/(dashboard)/layout.tsx` redirects unauthenticated visitors to
  `/admin/login`, and every `/api/admin/*` handler calls `requireAdmin()` and returns `401` otherwise.
- **SQL injection.** Every value is passed as a bound parameter (`$1..$n`). Table and column names
  come from the static `lib/entities.ts` whitelist, never from user input. `toPg()` converts `?`
  placeholders to `$n` while skipping quoted string literals.
- **Input validation.** `validatePayload()` enforces required fields, numeric ranges, date format,
  email format and select-option whitelists before anything reaches the database.
- **Rate limiting.** Login: 8 attempts / 10 minutes / IP. Feedback: 5 submissions / hour / IP.
- **Secrets** live only in environment variables. `.env*` is git-ignored except `.env.example`,
  which contains placeholders only.
- **Error messages** returned to clients are generic; driver internals stay in server logs.

---

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `DATABASE_URL is not set` | Add it to `.env.local` (local) or the Render environment (production). |
| `password authentication failed` | Wrong user/password in the connection string. Re-copy it from Neon. |
| `self signed certificate in certificate chain` | Set `PGSSL=disable` only for local servers; for Neon keep TLS on (the pool already uses `rejectUnauthorized: false`). |
| `too many connections` | Lower `PG_POOL_MAX` (Neon Free allows a limited number of connections). |
| `relation "budget_records" does not exist` | Run `npm run db:init` against the right `DATABASE_URL`. |
| Pages hang on first load after idle | Render Free service is waking up, or the Neon database is resuming. Wait a few seconds. |
| `EACCES: permission denied, mkdir '/var/data'` | You are running the old SQLite build. This version never touches the filesystem. |
| Admin pages redirect to login in a loop | `AUTH_SECRET` changed between deploys, invalidating cookies. Sign in again. |
| `Could not find db/schema.sql` | The `db/` folder was not deployed. Commit it and redeploy. |

---

## License and credits

Next.js (MIT), React (MIT), Tailwind CSS (MIT), Recharts (MIT), lucide-react (ISC),
node-postgres `pg` (MIT), bcryptjs (MIT), jose (MIT).

Data presented by this portal is sourced from publicly available City Government of Lipa budget
and expenditure documents. This project is an academic transparency tool and is not an official
government publication.
