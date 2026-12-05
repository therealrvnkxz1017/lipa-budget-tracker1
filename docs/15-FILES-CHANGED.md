# 15 — Files Changed, Added and Removed

**Project:** Lipa Budget Tracker
**Change set:** SQLite → PostgreSQL (Neon) migration + Render Free deployment preparation
**Version:** 1.x → 2.0.0

This document lists every file that was **modified**, **added**, or **removed** during the migration. Files not listed here were not touched. No page was redesigned, no feature was removed, and no component's markup or styling was changed.

---

## 1. Summary

| Category | Count |
| --- | --- |
| Files modified | 25 |
| Files added | 11 |
| Files removed | 2 (one temporary backup, one dependency) |
| Files unchanged | everything else (all UI components, all CSS, all static pages' markup) |

The design — colours, typography, layout, navigation, responsive behaviour — is **byte-for-byte unchanged** in every component. Only data access changed.

---

## 2. Files modified

### 2.1 Core data layer

| File | What changed | Why |
| --- | --- | --- |
| `lib/db.ts` | **Rewritten.** Removed all `fs`/`path`/`better-sqlite3` usage. Added `pg.Pool` singleton, `toPg()` placeholder converter, type parsers, `initDb()` schema bootstrap, `query`/`queryOne`/`execute`/`insertReturningId`/`withTransaction`, error-code helpers, `logActivity`, `closePool`. | This file contained the `mkdirSync('/var/data')` call that crashed Render. It is the root of the migration. |
| `lib/queries.ts` | **Rewritten.** All 24 functions converted to `async`. SQLite functions replaced (`datetime('now')` → `NOW()`, `substr` → `EXTRACT`, `LIKE` → `ILIKE`). `UNION` subqueries aliased. Numeric aliases normalised. `Promise.all` for parallel aggregates. | `better-sqlite3` was synchronous; `pg` is async. SQLite-specific SQL does not run on PostgreSQL. |
| `lib/admin-options.ts` | **Rewritten.** `getOptionMap()` is now `async` and `await`s `getDepartments`, `getCategories`, `getProjects`, `getYears` via `Promise.all`. | Its dependencies became async. |
| `lib/backup-tables.ts` | **Added** (see §3). | Central list of tables included in JSONB backups. |

### 2.2 Components

| File | What changed | Why |
| --- | --- | --- |
| `components/admin-entity-page.tsx` | `export default function` → `export async function`; `await query(...)`; `await getOptionMap()`. | It is an async Server Component that reads the database directly. |

**No other component was modified.** `app-shell.tsx`, `charts.tsx`, `ui.tsx`, `admin-crud.tsx`, `backup-manager.tsx`, `budget-calculator.tsx`, `comparison-tool.tsx`, `faq-accordion.tsx`, `feedback-form.tsx`, `query-controls.tsx`, `theme-provider.tsx`, `year-pills.tsx` and `account-settings.tsx` are unchanged. This is a direct consequence of the type-parser strategy described in `docs/14-MIGRATION-GUIDE.md` §3.2.

### 2.3 API routes

| File | What changed |
| --- | --- |
| `app/api/admin/[entity]/route.ts` | `export const dynamic = 'force-dynamic'`; `await query(...)`; `$n` placeholders; `NOW()`; `RETURNING id` via `insertReturningId`; `await logActivity(...)`; PostgreSQL error-code mapping to 400s. |
| `app/api/admin/[entity]/[id]/route.ts` | Same conversion, plus `Number(params.id)` validation (400 on non-numeric), `queryOne` existence check, `updated_at = NOW()`, `rowCount === 0` → 404, FK-violation → friendly 400 on delete. |
| `app/api/admin/backup/route.ts` | **Rewritten.** No `fs`. Builds a JSON snapshot of `BACKUP_TABLES`, stores it in `backups.data` (`JSONB`), computes human-readable `size`, `RETURNING id`, logs activity. |
| `app/api/admin/restore/route.ts` | **Rewritten.** Reads `data` from `backups`, restores inside `withTransaction`, column-aware inserts, `setval` sequence resets, 404 on unknown filename. |
| `app/api/admin/settings/route.ts` | `queryOne`/`execute`, `$n` placeholders, `await logActivity`, unique-violation mapping. |
| `app/api/auth/login/route.ts` | `queryOne('SELECT * FROM users WHERE email = $1')`, `await logActivity`. |
| `app/api/feedback/route.ts` | `insertReturningId(... RETURNING id)`. |

`app/api/auth/logout/route.ts` was **not modified** — it already used `destroySession()` and contained no SQL.

### 2.4 Pages (async conversion + `force-dynamic`)

Fourteen pages were converted from synchronous to async Server Components and had `export const dynamic = 'force-dynamic'` added:

| File | Notes |
| --- | --- |
| `app/page.tsx` | Homepage |
| `app/dashboard/page.tsx` | Aggregates |
| `app/budget-records/page.tsx` | Records list |
| `app/expenditures/page.tsx` | Expenditures list |
| `app/departments/page.tsx` | Departments |
| `app/projects/page.tsx` | Projects |
| `app/documents/page.tsx` | Documents |
| `app/reports/page.tsx` | Reports |
| `app/about/page.tsx` | About |
| `app/analytics/page.tsx` | **Manual fix** — `Promise.all` + `flatMap` (see §5) |
| `app/timeline/page.tsx` | **Manual fix** — precomputed `Map` before render (see §5) |
| `app/admin/(dashboard)/page.tsx` | Admin dashboard |
| `app/admin/(dashboard)/activity-logs/page.tsx` | Activity logs |
| `app/admin/(dashboard)/backup/page.tsx` | Backup page — also had its explanatory text updated from "copies the SQLite file to `data/backups/`" to "stores a JSON snapshot in `backups.data`". |

In addition, `export const dynamic = 'force-dynamic'` was added to the admin layout and to the remaining admin pages that render database-backed shells, so no page serves stale cached data:

`app/admin/(dashboard)/layout.tsx`, `app/admin/(dashboard)/budget-records/page.tsx`, `app/admin/(dashboard)/categories/page.tsx`, `app/admin/(dashboard)/departments/page.tsx`, `app/admin/(dashboard)/documents/page.tsx`, `app/admin/(dashboard)/expenditures/page.tsx`, `app/admin/(dashboard)/feedback/page.tsx`, `app/admin/(dashboard)/projects/page.tsx`, `app/admin/(dashboard)/reports/page.tsx`, `app/admin/(dashboard)/settings/page.tsx`, plus `app/faq/page.tsx` and `app/feedback/page.tsx`.

### 2.5 Configuration and project files

| File | What changed |
| --- | --- |
| `package.json` | Version → `2.0.0`. **Removed** `better-sqlite3` and the `allowScripts` block. **Added** `pg@8.13.1` and `@types/pg@8.11.10`. **Added** scripts `db:init`, `db:check`, `db:import-sqlite`. `engines.node` kept at `>=20.0.0`. |
| `package-lock.json` | Regenerated by `npm install` after the dependency swap. `better-sqlite3` and its transitive native build deps removed; `pg` and its deps added. |
| `next.config.mjs` | `serverComponentsExternalPackages: ['better-sqlite3']` → `['pg']`. |
| `.env.example` | Removed `LIPA_DATA_DIR`. Documents `DATABASE_URL`, `AUTH_SECRET`, `PGSSL`, `PG_POOL_MAX`, `NODE_ENV`. Placeholders only — no real credentials. |
| `.gitignore` | Added `!.env.example` so the template is committed while real `.env` files stay ignored. Relabelled the `data/` block as legacy SQLite-era storage. |
| `README.md` | **Fully rewritten** for the PostgreSQL edition: what-changed table, feature list, local setup, env-var table, database scripts, SQLite migration procedure, Render + Neon deployment, project structure, 13-table schema, type mapping, index list, security notes, troubleshooting. |
| `docs/00-START-HERE.md` | Updated to point at the new PostgreSQL documents and to note the SQLite → PostgreSQL change. |

---

## 3. Files added

| File | Purpose |
| --- | --- |
| `db/schema.sql` | The complete, idempotent PostgreSQL schema — 13 tables, all constraints, 5 original + 6 additive indexes. Applied automatically on first connection and by `npm run db:init`. |
| `scripts/_env.mjs` | Shared helper: loads `.env.local` then `.env`, builds the same connection options as `lib/db.ts`, exits with a clear message if `DATABASE_URL` is missing. |
| `scripts/db-init.mjs` | Applies `db/schema.sql`, reports tables and index count, seeds the administrator only if `users` is empty. |
| `scripts/db-check.mjs` | Verifies all 13 tables and 5 original indexes exist, prints row counts, confirms an admin account, exits non-zero on failure. |
| `scripts/import-sqlite.mjs` | Safe legacy SQLite → PostgreSQL importer. Uses Node 22 `node:sqlite` (no native compile). Supports `--dry-run` and `--include-users`. Transactional, column-aware, resets sequences. |
| `lib/backup-tables.ts` | Single source of truth for which tables a backup snapshot includes (`users` and `backups` excluded). |
| `render.yaml` | Render Blueprint: Free plan, `npm install && npm run build`, `npm run start`, health check `/`, `DATABASE_URL` (`sync: false`), `AUTH_SECRET` (`generateValue: true`), `PG_POOL_MAX=5`. No `disk:` block. |
| `docs/13-RENDER-NEON-DEPLOYMENT.md` | Step-by-step Neon + GitHub + Render deployment guide. |
| `docs/14-MIGRATION-GUIDE.md` | Technical narrative of the SQLite → PostgreSQL migration. |
| `docs/15-FILES-CHANGED.md` | This document. |
| `docs/16-TESTING-REPORT.md` | Full test matrix with real PASS/FAIL results. |

---

## 4. Files removed

| Item | Type | Reason |
| --- | --- | --- |
| `lib/db.sqlite.ts.bak` | Temporary file | Created as a safety copy of the old `lib/db.ts` during the rewrite. Deleted once the new implementation was verified, so the shipped ZIP contains no dead code. |
| `better-sqlite3` (+ `@types/better-sqlite3`, `allowScripts`) | Dependency | Replaced by `pg`. Removing it eliminates the native compilation step that frequently fails on hosting platforms. |

### 4.1 Concepts removed (not files)

- `LIPA_DATA_DIR` environment variable — gone from `.env.example`, `render.yaml`, `README.md` and all code.
- `data/` directory requirement — the application no longer reads or writes it. The `.gitignore` entry remains only to ignore any leftover files from the SQLite era.
- `DB_PATH`, `BACKUP_DIR`, `fs.mkdirSync`, `fs.copyFileSync` — all removed from the data layer.

---

## 5. The two non-mechanical edits

Two page conversions could not be done by the automated "prefix with `await`" pass and were fixed by hand. They are called out here because they are the only places where page *logic* (not just syntax) changed.

### `app/analytics/page.tsx`

The naive pass produced invalid code (`await` applied to a member access inside `flatMap`). Replaced with:

```ts
const catByYear = await Promise.all(
  years.map(async (y) => ({ y, rows: await getCategoryBreakdown(y) })),
);
const points = catByYear.flatMap(({ y, rows }) =>
  rows.map((c) => ({ categoryId: c.id, year: y, allocated: c.allocated, spent: c.spent })),
);
```

The resulting `points` array is identical in shape to what the old synchronous code produced, so the chart is unchanged.

### `app/timeline/page.tsx`

The naive pass put `await` inside a JSX `.map()` callback. Replaced by precomputing a lookup before render:

```ts
const breakdowns = new Map<number, { depts: any[]; cats: any[] }>();
await Promise.all(
  ordered.map(async (s) => {
    const [depts, cats] = await Promise.all([
      getDepartmentBreakdown(s.year),
      getCategoryBreakdown(s.year),
    ]);
    breakdowns.set(s.year, { depts, cats });
  }),
);
```

and in the JSX: `const { depts, cats } = breakdowns.get(s.year) ?? { depts: [], cats: [] };`.

The rendered output is identical to before.

---

## 6. What was deliberately **not** changed

To be explicit, since the brief required preserving the design and features:

- **No CSS file was modified.** `app/globals.css` and `tailwind.config.ts` are untouched.
- **No colour, font, spacing or layout value changed.**
- **No navigation entry added or removed.** `lib/nav.ts` is untouched.
- **No page's markup was restructured.** Only the function signature, `await` placement and the `dynamic` export changed.
- **No feature was removed.** All 13 public routes, 12 admin routes and 10 API endpoints remain.
- **No table, column or feature was invented.** The schema was derived from the existing code.
- **`lib/auth.ts`, `lib/calc.ts`, `lib/entities.ts`, `lib/format.ts`, `lib/nav.ts`, `lib/rate-limit.ts`, `lib/api-helpers.ts`** — unchanged (they contained no SQLite-specific code).
- **`netlify.toml`, `vercel.json`** — left in place; they do not interfere with Render and may be useful if the project is deployed elsewhere.

---

*End of file-change list.*
