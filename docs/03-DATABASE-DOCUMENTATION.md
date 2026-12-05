# 3. Database Documentation — LIPA BUDGET TRACKER

**Engine:** SQLite 3 (via `better-sqlite3` 11.3.0)
**Database file:** `data/lipa.db` (override with `LIPA_DATA_DIR`)
**Journal mode:** WAL (`journal_mode = WAL`)
**Foreign keys:** enforced (`PRAGMA foreign_keys = ON`)
**Schema source:** `lib/db.ts` → `SCHEMA` constant, executed on every startup with `CREATE TABLE IF NOT EXISTS`
**Verification:** the structures below were dumped from the live database (`SELECT sql FROM sqlite_master`) after a fresh start, not reconstructed from memory.

SQLite uses **dynamic typing** with type affinity. `INTEGER` columns store whole numbers, `REAL` stores floating-point pesos, `TEXT` stores strings and ISO-8601 timestamps. `INTEGER PRIMARY KEY AUTOINCREMENT` is an alias for the internal `rowid`.

---

## 3.1 Entity inventory — existing vs proposed

The proposed system listed twelve entities. **All twelve exist.** One additional table (`reports`) exists and is used by the report-saving feature.

| # | Proposed entity | Actual table | Exists? | Notes |
|---|---|---|---|---|
| 1 | Users | `users` | ✅ Yes | Administrator accounts only; no public user registration |
| 2 | Departments | `departments` | ✅ Yes | Unique department code |
| 3 | Budget Years | `budget_years` | ✅ Yes | One row per fiscal year; `year` unique |
| 4 | Budget Records | `budget_records` | ✅ Yes | Allocations, FK to department + category |
| 5 | Expenditure Records | `expenditure_records` | ✅ Yes | Disbursements, FK to department + category + project |
| 6 | Expenditure Categories | `expenditure_categories` | ✅ Yes | Includes chart colour |
| 7 | Projects | `projects` | ✅ Yes | Allocated vs spent, status, dates |
| 8 | Financial Documents | `financial_documents` | ✅ Yes | Metadata + external URL |
| 9 | Budget Calendar | `budget_calendar` | ✅ Yes | Dated budget events |
| 10 | Activity Logs | `activity_logs` | ✅ Yes | Audit trail |
| 11 | Feedback | `feedback` | ✅ Yes | Public submissions + status |
| 12 | Backups | `backups` | ✅ Yes | Metadata for snapshot files on disk |
| — | *(not proposed)* | `reports` | ➕ Extra | Saved report definitions (`title`, `report_type`, `params`) |

No proposed table is missing. No table was invented during this audit. The only table outside the proposal is `reports`, which already existed in the original code.

---

## 3.2 Table definitions

### 3.2.1 `users`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate key |
| `name` | TEXT | NOT NULL | Display name |
| `email` | TEXT | NOT NULL, **UNIQUE** | Login identifier, stored lower-case |
| `password_hash` | TEXT | NOT NULL | bcrypt hash (cost 10) — never plaintext |
| `role` | TEXT | NOT NULL, DEFAULT `'admin'` | Reserved for future roles |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | UTC timestamp |

Seed: exactly one row, `admin@lipabudget.gov.ph`, created only when the table is empty.

### 3.2.2 `departments`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `name` | TEXT | NOT NULL |
| `code` | TEXT | NOT NULL, **UNIQUE** |
| `head` | TEXT | nullable |
| `description` | TEXT | nullable |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.3 `expenditure_categories`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `name` | TEXT | NOT NULL |
| `code` | TEXT | NOT NULL, **UNIQUE** |
| `color` | TEXT | NOT NULL, DEFAULT `'#278BFF'` |
| `description` | TEXT | nullable |

### 3.2.4 `budget_years`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `year` | INTEGER | NOT NULL, **UNIQUE** |
| `total_budget` | REAL | NOT NULL, DEFAULT `0` |
| `notes` | TEXT | nullable |
| `source` | TEXT | nullable |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.5 `budget_records`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `year` | INTEGER | NOT NULL |
| `department_id` | INTEGER | NOT NULL, **FK → `departments(id)` ON DELETE CASCADE** |
| `category_id` | INTEGER | **FK → `expenditure_categories(id)` ON DELETE SET NULL** |
| `allocated_amount` | REAL | NOT NULL, DEFAULT `0` |
| `description` | TEXT | nullable |
| `source` | TEXT | nullable |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` (verified / pending / unverified) |
| `is_demo` | INTEGER | NOT NULL, DEFAULT `0` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.6 `expenditure_records`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `year` | INTEGER | NOT NULL |
| `department_id` | INTEGER | NOT NULL, **FK → `departments(id)` ON DELETE CASCADE** |
| `category_id` | INTEGER | **FK → `expenditure_categories(id)` ON DELETE SET NULL** |
| `project_id` | INTEGER | **FK → `projects(id)` ON DELETE SET NULL** |
| `amount` | REAL | NOT NULL, DEFAULT `0` |
| `description` | TEXT | nullable |
| `expense_date` | TEXT | nullable, `YYYY-MM-DD` |
| `source` | TEXT | nullable |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` |
| `is_demo` | INTEGER | NOT NULL, DEFAULT `0` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.7 `projects`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `name` | TEXT | NOT NULL |
| `department_id` | INTEGER | **FK → `departments(id)` ON DELETE SET NULL** |
| `year` | INTEGER | NOT NULL |
| `allocated_amount` | REAL | NOT NULL, DEFAULT `0` |
| `spent_amount` | REAL | NOT NULL, DEFAULT `0` |
| `status` | TEXT | NOT NULL, DEFAULT `'Ongoing'` |
| `description` | TEXT | nullable |
| `start_date` | TEXT | nullable |
| `end_date` | TEXT | nullable |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` |
| `is_demo` | INTEGER | NOT NULL, DEFAULT `0` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.8 `financial_documents`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `title` | TEXT | NOT NULL |
| `doc_type` | TEXT | NOT NULL, DEFAULT `'PDF'` |
| `year` | INTEGER | nullable |
| `source` | TEXT | nullable |
| `url` | TEXT | nullable |
| `description` | TEXT | nullable |
| `file_size` | TEXT | nullable |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` |
| `uploaded_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.9 `budget_calendar`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `title` | TEXT | NOT NULL |
| `event_date` | TEXT | NOT NULL |
| `event_type` | TEXT | NOT NULL, DEFAULT `'Budget Period'` |
| `year` | INTEGER | nullable |
| `description` | TEXT | nullable |

### 3.2.10 `activity_logs`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `user_name` | TEXT | NOT NULL |
| `action` | TEXT | NOT NULL (LOGIN / CREATE / UPDATE / DELETE / BACKUP / RESTORE) |
| `entity` | TEXT | NOT NULL |
| `entity_id` | TEXT | nullable (text so `-` and numeric ids share a column) |
| `details` | TEXT | nullable |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.11 `feedback`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `name` | TEXT | nullable (defaults to "Anonymous" at insert) |
| `email` | TEXT | nullable |
| `subject` | TEXT | NOT NULL (≤ 160 chars enforced in the API) |
| `message` | TEXT | NOT NULL (≤ 4000 chars enforced in the API) |
| `status` | TEXT | NOT NULL, DEFAULT `'new'` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

### 3.2.12 `backups`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `filename` | TEXT | NOT NULL |
| `size` | TEXT | nullable (human-readable, e.g. `104.0 KB`) |
| `note` | TEXT | nullable |
| `created_by` | TEXT | nullable |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

The physical `.db` snapshot is written to `data/backups/`; this table only records metadata.

### 3.2.13 `reports` *(extra, existing)*

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT |
| `title` | TEXT | NOT NULL |
| `report_type` | TEXT | NOT NULL |
| `params` | TEXT | nullable (JSON string) |
| `created_by` | TEXT | nullable |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` |

---

## 3.3 Indexes

| Index | Table | Column | Reason |
|---|---|---|---|
| `idx_budget_year` | `budget_records` | `year` | Year filtering and yearly summaries |
| `idx_budget_dept` | `budget_records` | `department_id` | Department breakdown |
| `idx_exp_year` | `expenditure_records` | `year` | Year filtering and trends |
| `idx_exp_dept` | `expenditure_records` | `department_id` | Department ranking |
| `idx_exp_cat` | `expenditure_records` | `category_id` | Category breakdown |

Unique constraints on `users.email`, `departments.code`, `expenditure_categories.code` and `budget_years.year` create implicit unique indexes.

---

## 3.4 Relationships and cardinality

| Parent | Child | Cardinality | Key | On delete |
|---|---|---|---|---|
| `departments` | `budget_records` | 1 : N | `budget_records.department_id` | CASCADE |
| `departments` | `expenditure_records` | 1 : N | `expenditure_records.department_id` | CASCADE |
| `departments` | `projects` | 1 : N | `projects.department_id` | SET NULL |
| `expenditure_categories` | `budget_records` | 1 : N | `budget_records.category_id` | SET NULL |
| `expenditure_categories` | `expenditure_records` | 1 : N | `expenditure_records.category_id` | SET NULL |
| `projects` | `expenditure_records` | 1 : N | `expenditure_records.project_id` | SET NULL |
| `budget_years` | `budget_records` | 1 : N *(logical)* | `year` = `year` | — (no FK) |
| `budget_years` | `expenditure_records` | 1 : N *(logical)* | `year` = `year` | — (no FK) |

**Important distinction:** the first six relationships are **declared foreign keys** enforced by SQLite. The last two are **logical relationships only** — `budget_records.year` and `expenditure_records.year` are plain integers, not foreign keys to `budget_years.year`. This is deliberate: records can exist for a fiscal year before a `budget_years` summary row is created, and the application's `getYears()` query unions years from four tables. The ERD shows these as dashed/logical relationships and they are labelled "(logical)" in the Mermaid source.

`activity_logs`, `feedback`, `backups`, `reports`, `financial_documents` and `budget_calendar` are **independent tables** with no foreign keys — they are not tied to a department or year by constraint (they carry optional `year` values for filtering).

---

## 3.5 Referential actions and their effect

- **Deleting a department cascades** to its budget records and expenditure records. This is intentional: a department's financial rows have no meaning without the department. The admin UI shows a delete confirmation.
- **Deleting a category sets `category_id` to NULL** on affected records, preserving the financial amounts. Reports then group those rows under "Uncategorised".
- **Deleting a project sets `project_id` to NULL** on linked expenditures, preserving the spend.
- Because foreign keys are enabled on every connection, these actions are enforced, not merely declared.

---

## 3.6 Data integrity rules enforced at the application layer

SQLite cannot express all business rules, so these are enforced in `lib/api-helpers.ts` and the route handlers:

1. **Required fields** per entity (e.g. year, department, amount, description for budget records).
2. **Numeric fields** must parse as numbers and respect `min` (amounts ≥ 0, fiscal year ≥ 2000).
3. **`optionSource` selects** must be positive integers (department/category/project ids).
4. **Static selects** must match one of the allowed values — `verification_status` ∈ {verified, pending, unverified}, project `status`, document `doc_type`, report `report_type`, calendar `event_type`, feedback `status`. *(This rule was added during the audit; previously any string was accepted.)*
5. **Email fields** must match a basic email pattern.
6. **Date fields** must be `YYYY-MM-DD`.
7. **Unique violations** are caught and returned as a friendly 400 ("A record with this unique value already exists").
8. **Feedback length limits** (subject ≤ 160, message ≤ 4000) and optional email validation.

---

## 3.7 Recommended improvements (NOT implemented — proposals only)

These are suggestions for a future version. They were **not** applied, because the brief required preserving the existing schema and not inventing tables.

1. **Add a real FK for fiscal years.** Either make `budget_records.year` reference `budget_years(year)` (requires a unique index, which exists) or introduce `budget_year_id`. This would guarantee that every record belongs to a defined fiscal year. Trade-off: it complicates data entry order.
2. **CHECK constraints** for `verification_status`, `status`, `doc_type`, `report_type` and non-negative amounts. This would push validation into the database as a second line of defence.
3. **`updated_at` triggers** so that updates made outside the API still refresh the timestamp.
4. **Soft delete** (`deleted_at`) for financial records to preserve audit history instead of hard deletion.
5. **Full-text search** (`FTS5`) on descriptions and sources if the dataset grows beyond a few thousand rows.
6. **Role table** if more than one administrator role is ever needed (`users.role` is currently a free-text column with a single value).
7. **Backup retention policy** — prune snapshots older than N days; currently every backup is kept.
8. **Store amounts as integer centavos** if exact decimal arithmetic becomes a requirement. Current `REAL` values are adequate for display and are formatted to two decimals, but floating-point sums can drift at very large scale.

---

## 3.8 Backup and restore behaviour

- **Backup:** `PRAGMA wal_checkpoint(TRUNCATE)` flushes the WAL into the main file, then the file is copied to `data/backups/lipa-backup-<ISO timestamp>.db` and a metadata row is inserted.
- **Restore:** the chosen file is `ATTACH`ed, then inside a single transaction the eleven data tables are cleared and repopulated from the backup (`departments`, `expenditure_categories`, `budget_years`, `projects`, `budget_records`, `expenditure_records`, `financial_documents`, `budget_calendar`, `feedback`, `activity_logs`, `reports`). The connection is then detached.
- **`users` and `backups` are intentionally excluded** from restore so that an old snapshot cannot overwrite the current administrator password or erase the backup history.
- Filenames are validated against path traversal (`/` and `..` rejected).
