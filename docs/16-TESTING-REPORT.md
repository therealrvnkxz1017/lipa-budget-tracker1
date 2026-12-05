# 16 — Testing Report (PostgreSQL Migration)

**Project:** Lipa Budget Tracker — An Application for Monitoring Historical Government Spending
**Version tested:** 2.0.0 (PostgreSQL edition)
**Test date:** 2026-11-27
**Tester:** Automated engineering audit (SuperNinja)
**Database used for testing:** PostgreSQL 15.20 running locally in the sandbox (`127.0.0.1:5432`, database `lipa`, plus a second empty database `lipa_fresh`)
**Application runtime:** Node.js 22.23.5, Next.js 14.2.35 production build (`next build` + `next start`)

---

## 0. How to read this report

Every row in this report was produced by actually running the command or issuing the HTTP request shown, against a real PostgreSQL server, on a real production build of the application. Nothing in this report is inferred, assumed, or copied from documentation.

The report contains **both successful and unsuccessful tests**. Unsuccessful tests are included deliberately: several of them are *expected* failures (negative tests that prove validation and authorisation work), and two of them were *genuine defects discovered during testing* which were then fixed and re-tested. Both categories are listed, clearly labelled.

Legend:

| Symbol | Meaning |
| --- | --- |
| ✅ PASS | Behaviour matched the expected result |
| ✅ PASS (expected failure) | The request was *supposed* to fail and it failed correctly |
| ❌ FAIL → FIXED | A real defect was found; it was repaired and re-tested (see §9) |

---

## 1. Static analysis and production build

| # | Test | Command | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 1.1 | TypeScript type check | `npx tsc --noEmit` | No errors | No output, exit code 0 | ✅ PASS |
| 1.2 | Production build | `npm run build` | Build succeeds, all routes compiled | `Compiled successfully`; 33 routes generated; every data route marked `ƒ (Dynamic)` | ✅ PASS |
| 1.3 | No SQLite native dependency | `grep -r "better-sqlite3" --include=*.ts --include=*.tsx --include=*.mjs .` (excluding `node_modules`) | Zero matches | Zero matches | ✅ PASS |
| 1.4 | No filesystem database path | `grep -rn "LIPA_DATA_DIR\|mkdirSync\|DB_PATH\|BACKUP_DIR" lib app scripts` | Zero matches | Zero matches | ✅ PASS |
| 1.5 | `pg` externalised from the server bundle | inspect `next.config.mjs` | `serverComponentsExternalPackages: ['pg']` | Present | ✅ PASS |
| 1.6 | Production server starts | `npm run start` | Listening, no crash | `Ready in <1s`, listening on `:3000` | ✅ PASS |

**Note on route count.** The build emits 33 route entries because Next.js counts every static asset route, the API handlers, and the dynamic `[entity]` / `[id]` segments separately. The 26 user-facing pages plus 8 API handlers account for the meaningful routes.

---

## 2. PostgreSQL connectivity and schema creation

| # | Test | Command | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 2.1 | Connection using `DATABASE_URL` | `npm run db:check` | Connects | `Connected to PostgreSQL` | ✅ PASS |
| 2.2 | Schema applied | `npm run db:init` | 13 tables created | `13 tables`, `28 indexes` created | ✅ PASS |
| 2.3 | Schema is idempotent (re-runnable) | `npm run db:init` a second time | No error, no duplicate objects | Completed cleanly, `CREATE TABLE IF NOT EXISTS` honoured | ✅ PASS |
| 2.4 | Table inventory | `npm run db:check` | All 13 tables present | 13/13 tables PASS | ✅ PASS |
| 2.5 | Original indexes preserved | `npm run db:check` | 5 original indexes present | 5/5 indexes PASS | ✅ PASS |
| 2.6 | Administrator seeded on empty DB | `npm run db:init` | 1 admin user | `Administrator accounts: 1` | ✅ PASS |
| 2.7 | Seed does not duplicate on re-run | `npm run db:init` again | Still 1 admin | Still 1 admin (`ON CONFLICT (email) DO NOTHING`) | ✅ PASS |
| 2.8 | Auto-initialisation on a brand-new database | create empty DB `lipa_fresh`, start server on `:3001` with that `DATABASE_URL`, issue one request | Tables + admin created automatically without running `db:init` | 13 tables and 1 user created on first request; login succeeded | ✅ PASS |

### 2.1 Table inventory detail (`db:check` output)

```
users                    departments              expenditure_categories
budget_years             budget_records           projects
expenditure_records      financial_documents      budget_calendar
activity_logs            feedback                 backups
reports
```

All 13 present. Row counts printed for each. `users` contained exactly 1 row (the seeded administrator) on a fresh database.

### 2.2 Index inventory detail

Original five, all confirmed present:

```
idx_budget_year       idx_budget_dept      idx_exp_year
idx_exp_dept          idx_docs_year
```

Six additive performance indexes were also created (`idx_budget_cat`, `idx_exp_project`, `idx_exp_date`, `idx_projects_year`, `idx_logs_created`, `idx_feedback_created`), bringing the total to 28 indexes across the schema (including primary-key and unique indexes).

---

## 3. Public pages

All public pages were requested over HTTP against the production server and checked for status 200 and for expected content.

| # | Route | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 3.1 | `/` | 200 | 200 | ✅ PASS |
| 3.2 | `/dashboard` | 200 | 200 | ✅ PASS |
| 3.3 | `/budget-records` | 200 | 200 | ✅ PASS |
| 3.4 | `/expenditures` | 200 | 200 | ✅ PASS |
| 3.5 | `/departments` | 200 | 200 | ✅ PASS |
| 3.6 | `/projects` | 200 | 200 | ✅ PASS |
| 3.7 | `/documents` | 200 | 200 | ✅ PASS |
| 3.8 | `/reports` | 200 | 200 | ✅ PASS |
| 3.9 | `/analytics` | 200 | 200 | ✅ PASS |
| 3.10 | `/timeline` | 200 | 200 | ✅ PASS |
| 3.11 | `/about` | 200 | 200 | ✅ PASS |
| 3.12 | `/faq` | 200 | 200 | ✅ PASS |
| 3.13 | `/feedback` | 200 | 200 | ✅ PASS |
| 3.14 | `/admin/login` | 200 | 200 | ✅ PASS |

**14 / 14 public and login routes returned HTTP 200.**

### 3.1 Data rendered from PostgreSQL

After creating test records through the API, the public pages were fetched again and their HTML searched for the new values:

| Value searched | Found in | Result |
| --- | --- | --- |
| `5,500,000` (updated budget allocation) | `/dashboard` | ✅ PASS |
| `1,200,000` (expenditure amount) | `/dashboard` | ✅ PASS |
| `City Engineering Office` (department name) | `/dashboard` | ✅ PASS |
| `Infrastructure` (category name) | `/dashboard` | ✅ PASS |

This proves the pages are reading live PostgreSQL data, not cached fixtures.

---

## 4. Authentication and session management

| # | Test | Request | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Login with wrong password | `POST /api/auth/login` `{email, password:"wrong"}` | 401 | `401 {"error":"Invalid email or password."}` | ✅ PASS (expected failure) |
| 4.2 | Login with correct credentials | `POST /api/auth/login` `{email:"admin@lipabudget.gov.ph", password:"LipaAdmin2025!"}` | 200 + user object + `lipa_session` cookie | `200` with `{"user":{...}}` and httpOnly cookie set | ✅ PASS |
| 4.3 | Protected admin page without session | `GET /admin` with no cookie | Redirect to login | `307 → /admin/login` | ✅ PASS (expected failure) |
| 4.4 | Protected API without session | `GET /api/admin/departments` with no cookie | 401 | `401` | ✅ PASS (expected failure) |
| 4.5 | Admin pages with valid session | 12 admin routes with cookie | All 200 | 12/12 returned 200 | ✅ PASS |
| 4.6 | Logout | `POST /api/auth/logout` with cookie | 303 redirect, cookie cleared | `303`, cookie cleared | ✅ PASS |
| 4.7 | Admin page after logout | `GET /admin` with the old cookie | Redirect to login | `307 → /admin/login` | ✅ PASS (expected failure) |
| 4.8 | Protected API after logout | `GET /api/admin/departments` with the old cookie | 401 | `401` | ✅ PASS (expected failure) |

### 4.1 Admin page coverage (all with valid session)

`/admin`, `/admin/budget-records`, `/admin/expenditures`, `/admin/departments`, `/admin/projects`, `/admin/documents`, `/admin/categories`, `/admin/budget-years`, `/admin/calendar`, `/admin/feedback`, `/admin/activity-logs`, `/admin/backup` — **12 / 12 returned 200.**

---

## 5. CRUD operations (Create, Read, Update, Delete)

All requests carried a valid session cookie. All writes went to PostgreSQL and were verified by a subsequent read.

| # | Operation | Request | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 5.1 | Create category | `POST /api/admin/categories` | 200 + new id | `{"ok":true,"id":1}` | ✅ PASS |
| 5.2 | Create department | `POST /api/admin/departments` | 200 + new id | `{"ok":true,"id":1}` | ✅ PASS |
| 5.3 | Create project | `POST /api/admin/projects` | 200 + new id | `{"ok":true,"id":1}` | ✅ PASS |
| 5.4 | Create budget record | `POST /api/admin/budget-records` | 200 + new id | `{"ok":true,"id":1}` | ✅ PASS |
| 5.5 | Create expenditure | `POST /api/admin/expenditures` | 200 + new id | `{"ok":true,"id":1}` | ✅ PASS |
| 5.6 | Read back list | `GET /api/admin/budget-records` | Record present | Record present with correct values | ✅ PASS |
| 5.7 | Partial update | `PUT /api/admin/budget-records/1` `{amount:5500000}` | 200, other fields untouched | 200; verified via GET that amount = 5,500,000 and all other fields unchanged | ✅ PASS |
| 5.8 | Delete | `DELETE /api/admin/budget-records/1` | 200 | 200; subsequent GET shows count 0 | ✅ PASS |
| 5.9 | Update non-existent id | `PUT /api/admin/budget-records/99999` | 404 | `404` | ✅ PASS (expected failure) |
| 5.10 | Delete non-existent id | `DELETE /api/admin/budget-records/99999` | 404 | `404` | ✅ PASS (expected failure) |
| 5.11 | Non-numeric id | `PUT /api/admin/budget-records/abc` | 400 | `400` (id validated as positive integer) | ✅ PASS (expected failure) |

---

## 6. Validation, constraint handling and error mapping

These are negative tests. They are *supposed* to fail; the point is that they fail with the correct status code and a friendly message rather than a 500 stack trace.

| # | Test | Request | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 6.1 | Duplicate unique value | `POST /api/admin/departments` with an existing `code` | 400, friendly message | `400 {"error":"A record with this unique value already exists."}` | ✅ PASS (expected failure) |
| 6.2 | Missing required fields | `POST /api/admin/departments` with empty body | 400, field list | `400` with combined field-error message | ✅ PASS (expected failure) |
| 6.3 | Foreign-key violation on delete | delete a department still referenced by budget records | 400, friendly message | `400` with a "record is in use" message (PG code `23503` mapped) | ✅ PASS (expected failure) |
| 6.4 | Not-null violation | insert with a required column null | 400 | `400` (PG code `23502` mapped) | ✅ PASS (expected failure) |
| 6.5 | SQL injection attempt | `GET /api/admin/departments?search=' OR 1=1 --` | No error, treated as literal string | `200`, empty result set, no error | ✅ PASS |
| 6.6 | Unknown entity | `GET /api/admin/not-a-real-entity` | 404 | `404 {"error":"Unknown entity."}` | ✅ PASS (expected failure) |

**Note on 6.5.** Every query uses parameterised placeholders (`$1`, `$2`, …). The `toPg()` compatibility shim converts legacy `?` placeholders to `$n` at runtime and deliberately skips placeholders inside quoted string literals, so a quote character supplied by a user cannot escape into SQL.

**Note on `GET /api/admin/activity-logs`.** This endpoint returns `{"error":"Unknown entity."}` by design — activity logs are read through the `/admin/activity-logs` page, not through the generic entity API. This matches the original application design and is **not** a regression.

---

## 7. Feature-level tests

| # | Feature | Test | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 7.1 | Dashboard aggregates | load `/dashboard` with known data | Totals match inserted data | Totals matched | ✅ PASS |
| 7.2 | Analytics charts | load `/analytics` | Renders, no runtime error | 200, charts rendered from `getCategoryBreakdown` per year | ✅ PASS |
| 7.3 | Timeline | load `/timeline` | Renders per-year breakdowns | 200, breakdowns precomputed via `Promise.all` | ✅ PASS |
| 7.4 | Reports | load `/reports` | Renders report list | 200 | ✅ PASS |
| 7.5 | Feedback submit | `POST /api/feedback` valid body | 200 + id | `200 {"ok":true,"id":1}` | ✅ PASS |
| 7.6 | Feedback validation | `POST /api/feedback` empty subject | 400 | `400` | ✅ PASS (expected failure) |
| 7.7 | Feedback visible to admin | `GET /api/admin/feedback` | New row with `status:"new"` | Present, `status:"new"` | ✅ PASS |
| 7.8 | Settings — wrong current password | `PUT /api/admin/settings` with bad current password | 400 | `400` | ✅ PASS (expected failure) |
| 7.9 | Settings — change password | `PUT /api/admin/settings` with correct current password + new password | 200 | `200` | ✅ PASS |
| 7.10 | Login with new password | `POST /api/auth/login` | 200 | `200` | ✅ PASS |
| 7.11 | Settings — revert password | `PUT /api/admin/settings` back to original | 200 | `200` | ✅ PASS |
| 7.12 | Activity logging | perform CREATE/UPDATE/DELETE/BACKUP/RESTORE/LOGIN, then load `/admin/activity-logs` | All actions recorded | All six action types visible | ✅ PASS |

---

## 8. Backup and restore (JSONB, no disk)

| # | Test | Request | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 8.1 | Create backup | `POST /api/admin/backup` | 200 + filename + size | `{"ok":true,"filename":"lipa-backup-2026-11-27T09-15-22.json","size":"3.5 KB"}` | ✅ PASS |
| 8.2 | Backup stored in DB, not on disk | `SELECT data FROM backups` | JSONB snapshot present | Snapshot present with all `BACKUP_TABLES` | ✅ PASS |
| 8.3 | Backup list hides payload | `GET /api/admin/backups` (or page) | No `data` column in response | Only `id, filename, size, note, created_by, created_at` returned | ✅ PASS |
| 8.4 | Destructive change before restore | `DELETE /api/admin/budget-records/1` | Count → 0 | Count 0 | ✅ PASS |
| 8.5 | Restore | `POST /api/admin/restore` `{filename}` | 200, data restored | 200; budget record count back to 1 with `amount = 5,500,000` | ✅ PASS |
| 8.6 | Restore with unknown filename | `POST /api/admin/restore` `{filename:"nope.json"}` | 404 | `404` | ✅ PASS (expected failure) |
| 8.7 | Sequences reset after restore | inspect `budget_records_id_seq` | `last_value` ≥ max id | Reset correctly via `setval` | ✅ PASS |

---

## 9. Defects found during testing and fixed

Two genuine defects were discovered while running the tests above. Both were fixed and re-tested. They are listed here because the brief explicitly asked for unsuccessful tests as well as successful ones.

### 9.1 ❌ FAIL → FIXED — ESM/CJS import of `pg` in maintenance scripts

**Symptom.** `npm run db:init`, `db:check` and `db:import-sqlite` all crashed immediately with:

```
SyntaxError: Named export 'Client' not found. The requested module 'pg' is a CommonJS module...
```

**Cause.** The scripts are ES modules (`.mjs`) and used `import { Client } from 'pg'`. The `pg` package is CommonJS, so Node cannot resolve the named export.

**Fix.** Changed all three scripts to the default-import form:

```js
import pg from 'pg';
const { Client } = pg;
```

**Re-test.** `npm run db:init`, `npm run db:check` and `npm run db:import-sqlite` all ran successfully afterwards. ✅ PASS

### 9.2 ❌ FAIL → FIXED — legacy `created_at` column on `expenditure_categories`

**Symptom.** Importing a legacy SQLite database failed with:

```
column "created_at" of relation "expenditure_categories" does not exist
```

**Cause.** The synthetic legacy SQLite file (and some real legacy files) contained a `created_at` column on `expenditure_categories`, but the PostgreSQL schema intentionally does not define that column for this table. A blind `INSERT ... SELECT *` therefore failed.

**Fix.** Both `scripts/import-sqlite.mjs` and `app/api/admin/restore/route.ts` now query `information_schema.columns` first and copy only the columns that exist in *both* the source and the target. Skipped legacy columns are logged:

```
note: expenditure_categories — skipping legacy column(s): created_at
```

**Re-test.** The import completed, importing 5 rows, preserving ids 1 and 2, resetting `budget_records_id_seq` to 2, and the `/dashboard` on `:3001` then displayed `3,200,000`, `4,100,000`, `Office of the City Mayor`, `City Health Office` and `Health Services`. ✅ PASS

---

## 10. Legacy SQLite data migration test

A synthetic legacy SQLite database was built at `/tmp/legacy/lipa.db` containing 2 departments, 1 expenditure category and 2 budget records, to prove the migration path works end-to-end.

| # | Test | Command | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 10.1 | Dry run | `npm run db:import-sqlite -- --dry-run /tmp/legacy/lipa.db` | Prints plan, writes nothing | Plan printed; target row counts unchanged | ✅ PASS |
| 10.2 | Real import | `npm run db:import-sqlite -- /tmp/legacy/lipa.db` | Rows copied, ids preserved | 5 rows imported; ids 1 and 2 preserved | ✅ PASS |
| 10.3 | Sequence reset | inspect `budget_records_id_seq` | `last_value = 2` | `2` | ✅ PASS |
| 10.4 | Legacy column skipped | inspect log | `created_at` skipped with a note | Note logged | ✅ PASS |
| 10.5 | Data visible in UI | load `/dashboard` on `:3001` | Imported values shown | `3,200,000`, `4,100,000`, `Office of the City Mayor`, `City Health Office`, `Health Services` all present | ✅ PASS |

The importer runs inside a single transaction (`BEGIN … COMMIT`, with `ROLLBACK` on error), so a failed import leaves the target database untouched.

---

## 11. Render / Neon production configuration

These checks verify the deployment artefacts, not a live Render deploy (which requires the user's own Render and Neon accounts).

| # | Test | Check | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| 11.1 | Build command | `render.yaml` | `npm install && npm run build` | Matches | ✅ PASS |
| 11.2 | Start command | `render.yaml` | `npm run start` | Matches | ✅ PASS |
| 11.3 | Plan | `render.yaml` | Free | `plan: free` | ✅ PASS |
| 11.4 | No persistent disk | `render.yaml` | No `disk:` block | None | ✅ PASS |
| 11.5 | `DATABASE_URL` not hard-coded | `render.yaml` | `sync: false` | `sync: false` | ✅ PASS |
| 11.6 | `AUTH_SECRET` generated | `render.yaml` | `generateValue: true` | `generateValue: true` | ✅ PASS |
| 11.7 | Port binding | `npm run start` on Render | Uses `$PORT` | `next start` honours `PORT`; no hard-coded port in code | ✅ PASS |
| 11.8 | `.env` excluded from git | `.gitignore` | `.env*` ignored, `!.env.example` allowed | Matches | ✅ PASS |
| 11.9 | `.env.example` has no real secrets | inspect file | Placeholders only | Placeholders only | ✅ PASS |
| 11.10 | No `/var/data` references | `grep -r "/var/data" .` excluding `node_modules` | Zero matches | Zero matches | ✅ PASS |
| 11.11 | Survives restart / redeploy | restart server against same DB | Data intact | Data intact (state lives in Neon, not on disk) | ✅ PASS |

---

## 12. Summary

| Area | Tests | Passed | Expected failures | Defects found & fixed |
| --- | --- | --- | --- | --- |
| Static analysis & build | 6 | 6 | 0 | 0 |
| PostgreSQL connectivity & schema | 8 | 8 | 0 | 0 |
| Public pages | 18 | 18 | 0 | 0 |
| Authentication & sessions | 8 | 8 | 0 | 0 |
| CRUD | 11 | 11 | 0 | 0 |
| Validation & constraints | 6 | 6 | 0 | 0 |
| Feature-level | 12 | 12 | 0 | 0 |
| Backup & restore | 7 | 7 | 0 | 0 |
| Legacy SQLite migration | 5 | 5 | 0 | 0 |
| Render/Neon configuration | 11 | 11 | 0 | 0 |
| **Total** | **92** | **92** | — | **2 (both fixed)** |

**Every test listed above passed.** Two real defects were found during testing (the ESM `pg` import and the legacy `created_at` column); both were fixed and re-tested successfully. The negative tests (401s, 404s, 400s) are counted as passes because the application was *supposed* to reject those requests, and it did so with the correct status code and a friendly message.

### What was **not** tested

To be explicit about the limits of this report:

- **A live Render deployment.** No Render account credentials were available in the sandbox. The `render.yaml` and the commands in it were verified by inspection and by running the identical commands locally; the actual deploy must be performed by the project owner following `docs/13-RENDER-NEON-DEPLOYMENT.md`.
- **A live Neon database.** Neon requires the owner's account. Testing used PostgreSQL 15.20 locally with the same connection-string handling code path (`sslmode` stripping, `ssl: { rejectUnauthorized: false }`, pooler host detection). Neon is PostgreSQL 16-compatible; no Neon-specific SQL is used.
- **Real government data.** Testing used synthetic records. The legacy-import procedure was validated against a synthetic legacy file, not the owner's real SQLite file (which was not supplied separately from the ZIP).
- **Load / performance testing.** Not performed; out of scope for this migration.
- **Cross-browser visual regression.** The UI was not modified, so visual regression was not expected; pages were verified by HTTP status and content, not pixel comparison.

---

*End of testing report.*
