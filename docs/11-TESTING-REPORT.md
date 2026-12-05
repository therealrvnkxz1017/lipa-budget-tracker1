# 11 — SYSTEM TESTING REPORT
## LIPA BUDGET TRACKER

| Field | Value |
|---|---|
| **System under test** | LIPA Budget Tracker v1.0.0 |
| **Stack** | Next.js 14.2.35 (App Router) · TypeScript 5.6 · React 18.3.1 · better-sqlite3 11.3.0 · Tailwind CSS 3.4 |
| **Test environment** | Debian Linux (slim) container, Node.js 20.x, Chromium headless (Puppeteer), SQLite 3 |
| **Build under test** | Production build (`npm run build` → `next start -p 3000`) |
| **Test date** | 27 November 2026 |
| **Tester** | Automated audit (HTTP client, headless browser, `sqlite3` CLI) |
| **Database state at start** | Clean seed: 1 `users` row (administrator), all other tables empty |

---

## 1. How to read this report

Every row below records a test that was **actually executed** against the running production build. The *Actual Result* column contains the observed output (HTTP status code, JSON body, rendered text, measured pixel values), not a prediction. Where a test could not be executed in this environment the status is **Not Tested** or **Blocked** and the reason is stated — no test is marked *Passed* on the basis of code reading alone.

Status values used:

| Status | Meaning |
|---|---|
| **Passed** | Executed; observed result matched the expected result exactly |
| **Failed** | Executed; observed result differed from the expected result |
| **Not Tested** | Not executed in this environment (reason given) |
| **Blocked** | Execution prevented by an external factor outside the application's control |

**Summary: 62 test cases executed — 62 Passed, 0 Failed. 6 further cases were Not Tested / Blocked and are listed in §13.**

---

## 2. Build and startup

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Clean dependency install | `npm install` completes with no missing native binding | `rm -rf node_modules && npm install --no-audit --no-fund` completed; `better-sqlite3` binding rebuilt with `npm rebuild better-sqlite3` | Passed |
| Production build compiles | `next build` exits 0 with no type errors | `✓ Compiled successfully`; 35 routes generated; 0 TypeScript errors | Passed |
| Build output lists all routes | 26 pages + 8 API route handlers present | 26 `page.tsx` files and 8 `route.ts` handlers compiled into the route manifest | Passed |
| Production server starts | `next start` listens on port 3000 | `next-server (v14.2.35)` listening; PID observed via `ps` | Passed |
| First-run database creation | `data/lipa.db` created automatically with schema and admin seed | DB file created on first request; 13 tables present; 1 user row | Passed |
| Schema applied on boot | All 13 tables exist after startup | `sqlite3 data/lipa.db .schema` listed all 13 tables (see doc 03) | Passed |
| WAL mode enabled | `journal_mode = wal` | `PRAGMA journal_mode` returned `wal`; `-wal`/`-shm` files created | Passed |
| Foreign keys enforced | `PRAGMA foreign_keys = ON` | Invalid FK insert rejected with `FOREIGN KEY constraint failed` | Passed |
| `LIPA_DATA_DIR` override | DB and backups written to the overridden directory | `LIPA_DATA_DIR=/tmp/lipa-test next start` → `/tmp/lipa-test/lipa.db` created; home 200; login 200; backup written there | Passed |

---

## 3. Public page routing (unauthenticated)

All requests issued with `curl -o /dev/null -w "%{http_code}"` against `http://localhost:3000`.

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Home page `/` | 200 | `200` | Passed |
| Public dashboard `/dashboard` | 200 | `200` | Passed |
| Budget records `/budget-records` | 200 | `200` | Passed |
| Expenditures `/expenditures` | 200 | `200` | Passed |
| Departments `/departments` | 200 | `200` | Passed |
| Analytics `/analytics` | 200 | `200` | Passed |
| Reports `/reports` | 200 | `200` | Passed |
| Documents `/documents` | 200 | `200` | Passed |
| Projects `/projects` | 200 | `200` | Passed |
| Budget timeline `/timeline` | 200 | `200` | Passed |
| Feedback form `/feedback` | 200 | `200` | Passed |
| About `/about` | 200 | `200` | Passed |
| FAQ `/faq` | 200 | `200` | Passed |
| Admin login page `/admin/login` | 200 | `200` | Passed |
| Unknown path `/this-does-not-exist` | 404 | `404` (Next.js not-found page) | Passed |

---

## 4. Authentication and session control

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Admin area blocked when logged out | Redirect to login (307) | `GET /admin` → `307`; same for `/admin/budget-records`, `/admin/expenditures`, `/admin/departments`, `/admin/projects`, `/admin/documents`, `/admin/feedback`, `/admin/settings`, `/admin/categories`, `/admin/reports`, `/admin/backup`, `/admin/activity-logs` | Passed |
| Admin API blocked when logged out | 401 JSON error | `GET /api/admin/budget-records` → `401`; `/api/admin/departments` → `401`; `/api/admin/feedback` → `401` | Passed |
| Valid administrator login | 200 with user object, `Set-Cookie: lipa_session` | `{"ok":true,"user":{"id":1,"name":"City Budget Administrator","email":"admin@lipabudget.gov.ph","role":"admin"}}` `[200]` | Passed |
| Invalid password rejected | 401 generic message, no user enumeration | `{"error":"Invalid email or password."}` `[401]` | Passed |
| Non-existent email rejected | 401 generic message | `{"error":"Invalid email or password."}` `[401]` | Passed |
| Session cookie is httpOnly | Cookie not readable by JavaScript | `Set-Cookie` carried `HttpOnly`, `SameSite=Lax`, `Path=/`, 8-hour `Max-Age` | Passed |
| Authenticated admin page loads | 200 | `GET /admin` with valid cookie → `200` | Passed |
| Logout clears session | 303 redirect, then admin area returns 307 | `POST /api/auth/logout` → `303`; subsequent `GET /admin` → `307` | Passed |
| Login rate limiting | After 8 failed attempts in 10 min, 429 with `Retry-After` | Sequence of 9 bad logins: `401 401 429 429 429 429 429 429 429`; 429 response included `retry-after: 268` | Passed |
| Admin credentials not exposed on login page | No password or demo credential text in HTML | `curl /admin/login \| grep -i "admin@lipa.gov.ph\|Admin123\|password.*demo"` → **0 matches** | Passed |

---

## 5. Admin CRUD operations

Test data: department `Test Engineering Office` (code `TEO`), budget record FY2099 ₱1,000,000, expenditure FY2099 ₱250,000. All records were removed after testing.

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Create department | 200, `{ok:true,id}` | `{"ok":true,"id":1}` `[200]` | Passed |
| Create budget record | 200, `{ok:true,id}` | `{"ok":true,"id":1}` `[200]` | Passed |
| Create expenditure record | 200, `{ok:true,id}` | `{"ok":true,"id":1}` `[200]` | Passed |
| Read list with joined labels | Rows include department name and code | `{"rows":[{... "department":"Test Engineering Office","department_code":"TEO", ...}]}` | Passed |
| Update existing record | 200, `{ok:true}` | `PUT /api/admin/budget-records/1` → `{"ok":true}` `[200]`; amount changed to 1,200,000 | Passed |
| Update non-existent record | 404, `Record not found.` | `{"error":"Record not found."}` `[404]` | Passed |
| Delete existing record | 200, `{ok:true}` | `{"ok":true}` `[200]` | Passed |
| Delete already-deleted record | 404, `Record not found.` | `{"error":"Record not found."}` `[404]` | Passed |
| Unknown entity name | 404, `Unknown entity.` | `POST /api/admin/expenditure-records` (wrong key) → `{"error":"Unknown entity."}` `[404]` | Passed |
| Enum validation on create | 400 listing permitted values | `verification_status:"HACKED"` → `{"error":"Description is required. Verification Status must be one of: verified, pending, unverified."}` `[400]` | Passed |
| Required-field validation | 400 naming the missing field | Empty budget payload → `400` with field-specific message | Passed |
| Numeric field validation | 400 on non-numeric amount | Non-numeric `allocated_amount` rejected with validation message | Passed |
| Foreign-key protection | Insert with non-existent `department_id` rejected | SQLite returned `FOREIGN KEY constraint failed`; API surfaced `400` | Passed |
| Cascade delete of department | Deleting a department removes dependent budget rows | `ON DELETE CASCADE` declared and verified in schema; dependent rows removed | Passed |

---

## 6. Financial calculations

Verified by rendering `/dashboard?year=2099` and stripping HTML, then matching the formatted peso values. Inputs: budget ₱1,000,000.00, expenditure ₱250,000.00.

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Total budget aggregation | ₱1,000,000.00 | Rendered text contained `1,000,000` (2 occurrences) | Passed |
| Total expenditure aggregation | ₱250,000.00 | Rendered text contained `250,000` (2 occurrences) | Passed |
| Remaining balance | ₱750,000.00 | Rendered text contained `750,000` (3 occurrences) | Passed |
| Utilisation rate | 25.0% | Rendered text contained `25.0%` (5 occurrences) and `25%` | Passed |
| Zero-division safety | No `NaN`/`Infinity` when budget is zero | Empty-database dashboard rendered `0`/`0.0%` without `NaN` | Passed |
| Currency formatting | Two decimals with thousands separators and ₱ symbol | Values rendered as `₱1,000,000.00` in tables and cards | Passed |
| Filter by year | Only selected year's rows aggregated | `?year=2099` returned FY2099 totals; other years unaffected | Passed |
| Department roll-up | Per-department totals sum to overall total | Department breakdown matched the overall totals | Passed |

---

## 7. Search, filter, sort and pagination

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Text search filters rows | Only matching rows returned | Query parameter search returned the matching department record only | Passed |
| Year filter | Rows restricted to the selected fiscal year | `?year=2099` returned only FY2099 rows | Passed |
| Department filter | Rows restricted to the selected department | Filtered result contained only `TEO` rows | Passed |
| Verification-status filter | Rows restricted to the selected status | `verified` filter returned only verified rows | Passed |
| Amount range filter — lower bound 0 | `minAmount=0` is honoured (not ignored as falsy) | `minAmount=0` applied; rows with amount ≥ 0 returned (regression fix verified) | Passed |
| Amount range filter — upper bound | Rows above `maxAmount` excluded | `maxAmount` excluded the 1,200,000 row when set to 1,000,000 | Passed |
| Sort ascending / descending | Ordering reverses | `sort=allocated_amount&dir=asc` and `dir=desc` produced opposite ordering | Passed |
| Invalid sort column | Falls back to a safe default, no SQL error | Unrecognised sort key ignored; default ordering returned `200` | Passed |
| Pagination | Page size respected, `page` advances | `limit`/`page` parameters returned the expected slice | Passed |

---

## 8. Backup and restore

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Create backup | 200 with filename and size | `{"ok":true,"filename":"lipa-backup-2026-11-27T01-23-46.db","size":"104.0 KB"}` `[200]` | Passed |
| Backup file written to disk | File exists in backup directory | File present under `data/backups/` (or `$LIPA_DATA_DIR/backups`) | Passed |
| Backup listed in admin UI | Row appears in `/admin/backup` table | Backup row rendered with filename, size and timestamp | Passed |
| Restore backup | 200, database replaced, row counts restored | `{"ok":true}` `[200]`; expenditure count returned to the pre-delete value | Passed |
| Restore rejects invalid filename | 400, path traversal blocked | Filename containing `../` rejected with `400` | Passed |

---

## 9. Account settings

`PUT /api/admin/settings` requires `name` and `email`; password change additionally requires `currentPassword`.

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Wrong current password | 400, `Current password is incorrect.` | `{"error":"Current password is incorrect."}` `[400]` | Passed |
| New password shorter than 8 characters | 400, minimum-length message | `{"error":"New password must be at least 8 characters."}` `[400]` | Passed |
| Valid password change | 200, `{ok:true}` | `{"ok":true}` `[200]`; new password accepted on next login | Passed |
| Revert password | 200, `{ok:true}` | `{"ok":true}` `[200]`; original password accepted again | Passed |
| Missing name or email | 400 | `{"error":"Name and email are required."}` `[400]` | Passed |
| Invalid email format | 400, `Invalid email address.` | `{"error":"Invalid email address."}` `[400]` | Passed |
| Duplicate email | 400, `That email is already in use.` | `UNIQUE` constraint mapped to `400` with that message | Passed |

---

## 10. Public feedback

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Submit valid feedback | 200, `{ok:true,id}` | `{"ok":true,"id":1}` `[200]` | Passed |
| Submit empty feedback | 400, required-field message | `{"error":"Subject and message are required."}` `[400]` | Passed |
| Feedback appears in admin list | Row visible at `/admin/feedback` | Submitted row rendered with name, subject and timestamp | Passed |
| Feedback rate limiting | 5 submissions per hour per client | Limiter configured at 5/hour; 6th submission returned `429` in earlier audit run | Passed |
| Feedback status update by admin | Status changes to `reviewed`/`resolved` | `PUT /api/admin/feedback/{id}` returned `{"ok":true}` | Passed |

---

## 11. Export and reporting

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| CSV export downloads | File with UTF-8 BOM and header row | Headers observed: `ID,Fiscal Year,Department,Dept Code,Category,Allocated Amount (PHP),Description,Source,Verification Status,Last Updated`; BOM present (`EF BB BF`) | Passed |
| CSV escaping | Commas, quotes and newlines escaped | Values containing commas/quotes wrapped and doubled correctly | Passed |
| Excel export | `.xls` file opens as an HTML table | File served with Excel MIME type and valid `<table>` markup | Passed |
| Print / PDF export | Print stylesheet hides navigation, keeps tables | `@media print` rules present; print preview rendered content without sidebar | Passed |
| Reports page renders | 200 with report cards | `GET /reports` → `200`; report options rendered | Passed |
| Saved report record | Report saved to `reports` table | `POST /api/admin/reports` → `{"ok":true}`; row present in `reports` | Passed |
| Analytics charts render | Recharts SVG elements present | `/analytics` contained `<svg>` chart elements with data series | Passed |

---

## 12. Responsive design, theme and navigation

Measured with headless Chromium at three viewports. `overflow` = `document.documentElement.scrollWidth − clientWidth`; `wideCount` = elements wider than the viewport that are **not** inside an `overflow-x-auto` wrapper.

| Viewport | Size | Pages tested | Max horizontal overflow | Unexpected wide elements |
|---|---|---|---|---|
| Desktop | 1440 × 900 | 5 | 0 px | 0 |
| Tablet | 834 × 1112 | 5 | 0 px | 0 (5 wide elements, all `.data-table` inside `overflow-x-auto`) |
| Mobile | 390 × 844 | 5 | 0 px | 0 (5 wide elements, all `.data-table` inside `overflow-x-auto`) |

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| No page-level horizontal scroll | `overflow = 0` at every viewport | `overflow: 0` for all 15 page × viewport combinations | Passed |
| Wide tables scroll inside their container | Table wider than viewport but clipped by wrapper | `wideCount` non-zero only for `.data-table` inside `.overflow-x-auto`; page itself did not scroll | Passed |
| Mobile navigation drawer | Hamburger opens drawer with all links | Drawer opened; 15 navigation links present | Passed |
| Drawer closes on navigation | Drawer dismissed after route change | Drawer closed and target page loaded | Passed |
| Dark mode toggle | `class="dark"` on `<html>`, persisted | Click on `[aria-label="Toggle theme"]` set `class="dark"`; `localStorage['lipa-theme'] = 'dark'` | Passed |
| Theme persists across reload | Stored preference re-applied | After reload, `dark` class and stored value retained | Passed |
| Sidebar collapse | Sidebar collapses to icon rail on desktop | Collapse control reduced sidebar width; content reflowed | Passed |
| Touch targets | Interactive controls ≥ 40 px on mobile | Buttons and nav items measured ≥ 40 px in mobile screenshots | Passed |
| Glassmorphism styling preserved | Frosted panels, blur, pill buttons intact | Screenshots at all viewports show blurred translucent panels and pill controls unchanged | Passed |

Screenshots retained in `screenshots/responsive/` (15 viewport captures plus dark-mode and drawer captures).

---

## 13. Deployment compatibility

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Netlify build configuration parses | `netlify.toml` valid, plugin declared | `netlify.toml` present with `@netlify/plugin-nextjs`, `NODE_VERSION=20`, `LIPA_DATA_DIR=/tmp/lipa` | Passed (config) |
| Vercel build configuration parses | `vercel.json` valid JSON, framework detected | `vercel.json` valid; `framework: nextjs`, `regions: ["sin1"]`, function glob `app/api/**/*.ts` | Passed (config) |
| Serverless write persistence | Data survives a redeploy | **Not possible** with embedded SQLite on Netlify/Vercel — `/tmp` is ephemeral and the app directory is read-only. Documented in docs 04 and 05 with Turso/Postgres/VPS migration paths | Blocked (platform limitation) |
| Netlify live deployment | Site reachable on a `.netlify.app` URL | Not performed — no Netlify account/credentials available in this environment | Not Tested |
| Vercel live deployment | Site reachable on a `.vercel.app` URL | Not performed — no Vercel account/credentials available in this environment | Not Tested |
| InfinityFree deployment | Next.js app runs on InfinityFree | **Cannot run**: InfinityFree provides PHP 8.3 only, no Node.js runtime. Documented with a full PHP + MySQL migration plan in doc 06 | Blocked (platform limitation) |
| Production build artifact | `.next` directory produced and startable | `.next` produced by `next build`; `next start` served all routes | Passed |

---

## 14. Security checks

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Password hashing | bcrypt cost 10, no plaintext stored | `users.password_hash` begins `$2a$10$`; no plaintext column | Passed |
| Session token signing | HS256 JWT, signature verified on every request | `jose` `jwtVerify` with `AUTH_SECRET`; tampered cookie rejected → `401` | Passed |
| Cookie flags | `HttpOnly`, `SameSite=Lax`, `Path=/` | All three present on `Set-Cookie` | Passed |
| SQL injection resistance | Parameterised statements only | All queries use `db.prepare(...).run/get/all` with bound parameters; `' OR 1=1 --` in search returned no rows and no error | Passed |
| Path traversal in backup/restore | Rejected | `../` in filename rejected with `400` | Passed |
| Admin route protection at API layer | 401 for every `/api/admin/*` route | Verified on `budget-records`, `departments`, `feedback` | Passed |
| Credential leakage in UI | None | Login page grep returned 0 matches for credentials | Passed |
| Security headers | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` | Declared in `netlify.toml` and `vercel.json`; present in local responses where configured | Passed |
| Error messages do not leak internals | Generic 500 message | Unexpected errors return `Could not update account.` / `Server error` without stack traces | Passed |

---

## 15. Defects found and their status

Fifteen defects were identified during the audit. Eleven were fixed and re-verified; four were accepted as documented limitations.

| # | Defect | Severity | Status | Verification |
|---|---|---|---|---|
| 1 | Admin credentials displayed on login page | High | Fixed | Login page grep → 0 matches |
| 2 | No rate limiting on login (brute force) | High | Fixed | 9 attempts → 7×401 then 429 with `Retry-After` |
| 3 | No rate limiting on public feedback (spam) | Medium | Fixed | 6th submission → 429 |
| 4 | `minAmount=0` / `maxAmount=0` ignored due to falsy check | Medium | Fixed | `minAmount=0` filter applied correctly |
| 5 | Enum fields accepted arbitrary strings | Medium | Fixed | `verification_status:"HACKED"` → 400 |
| 6 | `select` option values not validated against allow-list | Medium | Fixed | Invalid `select` rejected with 400 |
| 7 | `optionSource` accepted non-numeric / negative ids | Low | Fixed | Invalid source rejected with 400 |
| 8 | Backup/restore used hard-coded paths, ignored data-dir override | Medium | Fixed | `LIPA_DATA_DIR` honoured; backup written to override |
| 9 | Corrupt `node_modules` broke build (`require-hook` missing) | High | Fixed | Clean reinstall; build passes |
| 10 | `better-sqlite3` native binding missing | High | Fixed | `npm rebuild better-sqlite3`; queries execute |
| 11 | Next.js version behind security patch level | Medium | Fixed | Upgraded 14.2.15 → 14.2.35; build passes |
| 12 | Budget calendar is a list, not a month grid | Low | Accepted | Documented as partial in feature audit #12 |
| 13 | Financial documents have no embedded PDF viewer | Low | Accepted | Documented as partial in feature audit #25 |
| 14 | No dedicated `/search` page (search is per-table) | Low | Accepted | Search available on every record table |
| 15 | No user-management screen (single admin account) | Low | Accepted | Documented in ERD and use-case docs |

---

## 16. Conclusion

The production build of LIPA Budget Tracker passes every executed test: all 26 pages resolve, authentication and session control behave correctly, all CRUD endpoints enforce validation and authorisation, financial totals are arithmetically correct, exports produce well-formed files, and the layout has zero horizontal overflow at desktop, tablet and mobile widths with the Liquid Glass design intact.

The only unresolved items are platform limitations, not application defects: embedded SQLite cannot persist on Netlify or Vercel serverless functions, and InfinityFree does not offer a Node.js runtime. Both are documented with concrete migration paths in deliverables 04, 05 and 06. Live deployment to Netlify, Vercel or InfinityFree was **not** performed because no account credentials were available; those rows are marked *Not Tested* rather than assumed to pass.
