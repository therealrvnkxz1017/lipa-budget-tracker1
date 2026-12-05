# 1. Complete System Analysis — LIPA BUDGET TRACKER

**Audit date:** 27 November 2026
**Source artefact:** `e9f2af1c-ff61-4e32-97f8-30f2f2aa9462.zip`
**Audited codebase:** `lipa-budget-tracker/` (Next.js 14.2.35 after the security patch applied during this audit)

---

## 1.1 What the system is

LIPA BUDGET TRACKER ("Where Does the Money Go?") is a **public financial-transparency web application for Lipa City, Batangas**. It publishes historical budget allocations and expenditures, breaks them down by department and expenditure category, computes utilisation and growth, and gives administrators a password-protected back office for maintaining the underlying records.

The application is a **single-tier, server-rendered web application**. There is no separate backend service: Next.js Route Handlers act as the API layer and talk directly to an embedded SQLite database file through `better-sqlite3`. This architecture decision drives every deployment conclusion later in this document.

The platform deliberately **ships empty**. The only seeded row is the administrator account. There is no demo mode and no fabricated financial data — every peso shown must be entered by an administrator. This is a stated design principle ("No invented figures") and it was preserved during the audit.

---

## 1.2 Technology stack (verified from `package.json` and source)

| Layer | Technology | Version | Role |
|---|---|---|---|
| Framework | Next.js (App Router) | 14.2.35 | Routing, server components, route handlers |
| Language | TypeScript | 5.6.2 | Type checking (`strict: false`) |
| UI runtime | React / React DOM | 18.3.1 | Component rendering |
| Styling | Tailwind CSS | 3.4.13 | Utility classes + CSS-variable theming |
| Post-processing | PostCSS / Autoprefixer | 8.4.47 / 10.4.20 | Vendor prefixes |
| Charts | Recharts | 2.12.7 | Bar, area, line, pie, radial charts |
| Icons | lucide-react | 0.451.0 | Icon set |
| Class helper | clsx | 2.1.1 | Conditional class names |
| Database | better-sqlite3 | 11.3.0 | Synchronous SQLite driver (native module) |
| Password hashing | bcryptjs | 2.4.3 | Cost factor 10 |
| Sessions | jose | 5.9.3 | HS256 JWT in an httpOnly cookie |
| Runtime | Node.js | ≥ 20 | Required by Next.js 14 and the native SQLite module |

There is **no ORM, no external database server, no PHP, no Python backend, and no Docker configuration** in the original project.

---

## 1.3 Architecture

```
Browser (React client components)
   │  HTML/RSC payload + fetch() JSON
   ▼
Next.js 14 App Router (Node.js server)
   ├── Server Components  → read data directly through lib/queries.ts
   ├── Route Handlers     → /api/auth/*, /api/admin/*, /api/feedback
   ├── lib/auth.ts        → JWT create/verify (jose, httpOnly cookie)
   ├── lib/api-helpers.ts → requireAdmin, validatePayload
   └── lib/db.ts          → better-sqlite3 singleton, schema, seed
          │
          ▼
   data/lipa.db  (SQLite, WAL mode, foreign_keys = ON)
   data/backups/ (timestamped .db snapshots)
```

Key architectural characteristics:

1. **Server-side rendering with `force-dynamic`.** Every data page declares `export const dynamic = 'force-dynamic'`, so figures are read from SQLite on each request rather than baked in at build time. This is correct for a live budget tracker, and it is also why a purely static export is not possible.
2. **Direct database access from server components.** Public pages call `lib/queries.ts` functions synchronously; there is no HTTP hop for page rendering.
3. **A generic CRUD API.** Instead of 8 separate CRUD controllers, one dynamic route (`/api/admin/[entity]`) serves ten entity types defined declaratively in `lib/entities.ts`. The same configuration drives the admin table UI, form fields, validation and SQL column lists.
4. **Singleton database handle.** `global.__lipaDb` prevents Next.js hot-reload from opening a new SQLite handle on every recompile.
5. **No client-side data store.** Filters are encoded in the URL (`?year=&dept=&category=&status=&q=&sort=`), which makes every filtered view shareable and bookmarkable.

### Directory layout (verified)

```
app/
  layout.tsx, page.tsx, globals.css
  dashboard/ budget-records/ expenditures/ departments/ projects/
  analytics/ timeline/ documents/ reports/ about/ faq/ feedback/
  admin/login/page.tsx
  admin/(dashboard)/            ← protected route group
    page.tsx + 11 sub-modules
  api/
    auth/login/route.ts, auth/logout/route.ts
    admin/[entity]/route.ts, admin/[entity]/[id]/route.ts
    admin/backup/route.ts, admin/restore/route.ts, admin/settings/route.ts
    feedback/route.ts
components/  14 files (ui, charts, app-shell, admin-crud, query-controls, …)
lib/         10 files (db, queries, entities, auth, api-helpers, calc, format, nav, rate-limit, admin-options)
data/        lipa.db + backups/ (created at runtime, not shipped)
```

**Measured size:** 26 `page.tsx` files, 8 API route files, 14 components, 10 library modules, **7,723 lines** of TypeScript/TSX/CSS (excluding dependencies). The application source is about 1.1 MB without `node_modules` and `.next`.

---

## 1.4 Pages and functionality actually present

### Public site (13 routes, all verified HTTP 200)

| Route | Purpose | Notable implementation |
|---|---|---|
| `/` | Homepage: hero, KPI cards, department bar chart, category pie, trend area chart, recent records, module grid, verification summary, calendar, footer | Reads `getYearSummaries`, `getDepartmentBreakdown`, `getCategoryBreakdown`, `getMonthlyTrend`, `getRecentRecords`, `getCalendar` |
| `/dashboard` | Financial dashboard with year selector | 4 KPI cards, 4 chart types, budget-difference calculator, yearly summary table, export buttons |
| `/budget-records` | Searchable/filterable appropriation register | Filters: year, department, category, status, keyword, sort; stat cards; CSV/Excel/PDF |
| `/expenditures` | Disbursement register | Same filter set plus project filter in query layer |
| `/departments` | Per-department allocation vs spending | Progress bars, utilisation, ranking |
| `/projects` | Project monitoring | Allocated vs spent, status, timeline dates |
| `/analytics` | Comparisons, trends, insights | Multi-year comparison tool, category comparison chart, insights list |
| `/timeline` | Year-by-year history | Year cards, department/category breakdown, calendar events |
| `/documents` | Financial document viewer | Source documents with type, year, external link, verification |
| `/reports` | Report builder | Annual / department / category report types, print + export, saved reports |
| `/about` | Mission, principles, data sources, formulas, glossary | `getSources()` |
| `/faq` | 14-question accordion | Client accordion component |
| `/feedback` | Public feedback form | POST `/api/feedback`, validation, rate limit |

### Admin area (12 protected routes + login)

`/admin/login` is public. Everything inside `app/admin/(dashboard)/` is wrapped by a server layout that calls `getSession()` and redirects to `/admin/login` when no valid cookie exists. Verified: unauthenticated `/admin` returns **307** to the login page; all 12 admin pages return **200** with a valid session.

Modules: Admin Dashboard, Budget Records, Expenditures, Departments, Projects, Categories, Financial Documents, Saved Reports, Feedback Management, Activity Logs, Backup & Restore, Account Settings.

### API surface (8 route files, 11 handlers)

| Method + path | Auth | Behaviour |
|---|---|---|
| `POST /api/auth/login` | public | bcrypt compare, JWT cookie, activity log, rate limited (8 / 10 min) |
| `POST /api/auth/logout` | public | destroys cookie, 303 to login |
| `GET /api/admin/[entity]` | admin | list rows using the entity's `listQuery` |
| `POST /api/admin/[entity]` | admin | validate + INSERT + activity log |
| `PUT /api/admin/[entity]/[id]` | admin | merge-with-existing, validate, UPDATE + `updated_at` |
| `DELETE /api/admin/[entity]/[id]` | admin | existence check, DELETE + activity log |
| `POST /api/admin/backup` | admin | WAL checkpoint, copy DB to `data/backups/`, record row |
| `POST /api/admin/restore` | admin | ATTACH backup, transactional DELETE+INSERT of 11 tables |
| `PUT /api/admin/settings` | admin | profile + password change (current password required) |
| `POST /api/feedback` | public | validate, INSERT, rate limited (5 / hour) |

---

## 1.5 Authentication and authorisation

- Passwords are stored as **bcrypt hashes** (cost 10), never plaintext.
- A successful login creates a **JWT (HS256)** signed with `AUTH_SECRET`, stored in the cookie `lipa_session` with `httpOnly`, `sameSite: 'lax'`, `secure` in production, and an **8-hour expiry**.
- `requireAdmin()` is called at the top of every mutating handler; it returns **401 JSON** when there is no session. Verified by curl.
- The admin layout performs a second, page-level check and redirects browsers to the login page.
- Every create, update, delete, login, backup and restore is written to `activity_logs` with the actor's name.
- **Gap found and fixed:** the login page displayed the seeded administrator email and password in a visible panel. That is a credential disclosure on a public page. It has been replaced with a neutral "Access is restricted" notice. The credentials remain documented only in the README for the project owner.
- **Gap found and fixed:** no throttling existed on login or feedback. An in-memory fixed-window limiter (`lib/rate-limit.ts`) now returns HTTP 429 after 8 failed logins per 10 minutes and 5 feedback submissions per hour per client address.
- **Remaining limitation (documented, not a defect):** there is no CSRF token. The session cookie is `sameSite=lax`, which blocks cross-site POSTs from forms in modern browsers, and all mutating endpoints require a JSON body, which a simple cross-origin form cannot send. This is an acceptable risk for this project scope but should be upgraded if the system is extended to multi-user roles.
- **Remaining limitation:** the in-memory limiter is per process. On a multi-instance deployment it must be replaced with a shared store (Redis/Upstash).

---

## 1.6 Database summary

Thirteen tables exist. Twelve match the proposed entity list; `reports` is an additional table used to store saved report definitions. Five indexes support the hot query paths (`budget_records.year`, `budget_records.department_id`, `expenditure_records.year`, `.department_id`, `.category_id`).

Full column-level documentation, keys, constraints and relationships are in **`03-DATABASE-DOCUMENTATION.md`**. Nothing in that document was inferred: it was produced from the live schema (`sqlite_master`) and the `SCHEMA` string in `lib/db.ts`.

---

## 1.7 Defects found during the audit

The following issues were identified by reading every source file and by exercising the running production build. Each entry states whether it was fixed.

| # | Defect | Severity | Status |
|---|---|---|---|
| 1 | `node_modules` bundled in the ZIP was incomplete/corrupt (`Cannot find module '../server/require-hook'` on build) | Blocker | Fixed by clean `npm install`; the deliverable ZIP excludes `node_modules` |
| 2 | `better-sqlite3` native binding missing because npm blocked install scripts | Blocker | Fixed with `npm install-scripts approve better-sqlite3` + `npm rebuild`; documented in setup guide |
| 3 | Static `select` fields (`verification_status`, `status`, `doc_type`, `report_type`, `event_type`, feedback `status`) accepted **any** string via the API — e.g. `"HACKED"` was stored | High | **Fixed** in `lib/api-helpers.ts`; now returns 400 with the allowed values |
| 4 | `optionSource` selects accepted `0`, negative and non-integer ids | Medium | **Fixed** — must be a positive integer |
| 5 | `minAmount` / `maxAmount` query options used truthiness, so a filter of `0` was silently ignored | Low | **Fixed** to explicit `undefined`/`null` checks |
| 6 | Public login page printed the administrator password | High | **Fixed** — removed |
| 7 | No rate limiting on `/api/auth/login` or `/api/feedback` | High | **Fixed** — `lib/rate-limit.ts`, 429 responses |
| 8 | `next@14.2.15` carried a known advisory | High | **Fixed** — upgraded to `14.2.35` (latest 14.x); build and runtime re-verified |
| 9 | Database path hard-coded to `process.cwd()/data`, which crashes on read-only serverless filesystems | Medium | **Fixed** — `LIPA_DATA_DIR` override; backup/restore now use the same path |
| 10 | `data/lipa.db` in the ZIP contained leftover test rows from an earlier session | Medium | **Fixed** — database removed from the deliverable; app recreates an empty DB with only the admin user |
| 11 | `.next/`, `.browser_data/`, `.psiphon_data/`, `outputs/`, `summarized_conversations/`, `static_site/` session artefacts inside the ZIP | Low | **Fixed** — excluded from the deliverable |
| 12 | README claimed Next.js 14.2.15 and did not mention `LIPA_DATA_DIR` | Low | **Fixed** — README updated |
| 13 | No `lint` script; `strict` mode disabled in `tsconfig` | Low | **Accepted** — enabling `strict` would require broad refactoring with no functional benefit for this submission; documented |
| 14 | `restore` intentionally skips `users` and `backups` | Informational | **By design** — prevents a restore from locking out the administrator or erasing backup history; documented |
| 15 | `getYears()` returns only the current year when all tables are empty | Informational | **By design** — avoids inventing fiscal years; documented |

No defect was hidden or suppressed. Nothing was marked "fixed" without a re-test; the evidence is in `11-TESTING-REPORT.md`.

---

## 1.8 What was deliberately **not** changed

- The **Liquid Glass / glassmorphism visual identity** (frosted panels, blur, blue gradient background, floating collapsible sidebar, pill buttons, light/dark themes) is untouched.
- The **information architecture and navigation** (13 public pages, 12 admin modules) is unchanged.
- The **empty-by-design data policy** is unchanged.
- The **schema** is unchanged. No table, column or constraint was added or removed, so existing databases remain compatible.
- No page was rebuilt from scratch. All changes are surgical edits to existing files plus three new files (`lib/rate-limit.ts`, `netlify.toml`, `vercel.json`).

---

## 1.9 Deployment reality (summary)

Because the application persists data in a local SQLite file and uses a native Node module, it needs **a Node.js runtime plus a persistent writable disk**. That combination is available on a VPS, Render, Railway, Fly.io with a volume, or a cPanel host offering Node.js — but **not** on standard Netlify or Vercel serverless functions, and **not** on InfinityFree (PHP/MySQL only).

Netlify and Vercel can still host a working **demonstration** by pointing `LIPA_DATA_DIR` at `/tmp`, but data resets on every cold start and redeploy. The honest options, with step-by-step instructions, are in documents 04, 05 and 06.
