# 3.2.3 Entity Relationship Diagram (ERD)

## 3.2.3.1 Scope and method

This ERD was produced by reading the live database, not by transcribing a proposal. The schema was extracted directly from `sqlite_master` in `data/lipa.db` and cross-checked against the `CREATE TABLE` statements in `lib/db.ts`. Every attribute, key, and constraint shown below exists in the running system. Where a relationship is enforced only by application code rather than by a database constraint, that is stated explicitly rather than drawn as a foreign key.

The database contains **13 tables**. Twelve correspond to the entities named in the project proposal; the thirteenth (`reports`) is an additional table found in the implementation. No proposed entity is missing.

## 3.2.3.2 The diagram

![LIPA Budget Tracker entity relationship diagram](images/erd.png)

*Full-resolution image: `images/erd.png` (2357 × 1826 px).*

## 3.2.3.3 Crow's Foot notation

The diagram uses crow's foot notation, the standard for relational modelling.

| Symbol at the end of a line | Meaning | Example in this schema |
|---|---|---|
| `‖` — two short vertical strokes | **Exactly one** (mandatory one) | The `departments` side of `departments → budget_records` |
| `o` — small circle | **Zero** (optional) | The `budget_records` side of the year relationship |
| `o{` — circle plus three prongs | **Zero or many** (optional many) | A department that may have no budget records yet |
| `|{` — stroke plus three prongs | **One or many** (mandatory many) | A department that must have at least one record |
| `‖—o{` | **One-to-zero-or-many** | `DEPARTMENTS ||--o{ BUDGET_RECORDS` |

Read a relationship from the entity nearest the symbol. In `DEPARTMENTS ||--o{ BUDGET_RECORDS`, the `||` sits at the departments end, so **one** department relates to **zero or many** budget records. The label on the line (`receives`) is the verb that reads correctly in that direction: "a department receives budget records".

## 3.2.3.4 Entities and attributes

Every table below is reproduced from the live schema. `PK` marks the primary key, `UK` a unique constraint, `FK` a foreign key. `NOT NULL` is shown where the constraint exists.

### 1. `users`

Stores administrator accounts. There is no public-user table: public visitors are unauthenticated and have no row.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `name` | TEXT | NOT NULL | Display name, e.g. "City Budget Administrator" |
| `email` | TEXT | NOT NULL, **UK** | Login identifier; uniqueness prevents duplicate accounts |
| `password_hash` | TEXT | NOT NULL | bcrypt hash, cost 10. Never a plain password |
| `role` | TEXT | NOT NULL, DEFAULT `'admin'` | Reserved for future role separation; currently always `admin` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | ISO-8601 creation timestamp |

**Note:** this table has no `updated_at` column, unlike the other mutable tables. A profile change therefore does not record when it happened; the `activity_logs` entry is the audit record instead.

### 2. `departments`

The organisational units that own budgets, expenditures, and projects.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `name` | TEXT | NOT NULL | Full department name |
| `code` | TEXT | NOT NULL, **UK** | Short code, e.g. `CTO`, `CEO`. Unique so reports can key on it |
| `head` | TEXT | NULL | Name of the department head |
| `description` | TEXT | NULL | Free-text purpose |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |

**Note:** there is no `contact_email` column. Contact details, if needed, belong in `description` or would require a schema migration.

### 3. `expenditure_categories`

The classification vocabulary shared by budget records and expenditure records. One table serves both so a category means the same thing in both contexts.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `name` | TEXT | NOT NULL | Category name, e.g. "Infrastructure" |
| `code` | TEXT | NOT NULL, **UK** | Short code |
| `color` | TEXT | NOT NULL, DEFAULT `'#278BFF'` | Hex colour used by the charts |
| `description` | TEXT | NULL | Free-text purpose |

**Note:** the `color` attribute is a presentation concern stored in the database. It is what allows the pie chart to assign a stable colour to each category across sessions.

### 4. `budget_years`

One row per fiscal year, holding the year-level total and notes.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `year` | INTEGER | NOT NULL, **UK** | Fiscal year, e.g. 2025. Unique: one row per year |
| `total_budget` | REAL | NOT NULL, DEFAULT 0 | Year-level ceiling, used for the year selector and comparisons |
| `notes` | TEXT | NULL | Context, e.g. ordinance reference |
| `source` | TEXT | NULL | Provenance of the figure |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Last modification timestamp |

**Important:** `budget_years.total_budget` is **not** the sum of `budget_records`. It is an independent year-level figure. The dashboard computes its totals from `budget_records` and `expenditure_records`, so the two can legitimately differ. This is a deliberate design choice, not a bug, and it is why the year relationship is logical rather than a foreign key.

### 5. `budget_records`

The allocation lines: how much a department receives in a given year, for a given category.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `year` | INTEGER | NOT NULL | Fiscal year. **Logical FK** to `budget_years.year` — see 3.2.3.6 |
| `department_id` | INTEGER | **NOT NULL**, FK → `departments(id)` **ON DELETE CASCADE** | Owning department. Deleting a department deletes its allocations |
| `category_id` | INTEGER | NULL, FK → `expenditure_categories(id)` **ON DELETE SET NULL** | Optional classification. Deleting a category leaves the record unclassified |
| `allocated_amount` | REAL | NOT NULL, DEFAULT 0 | Money allocated, in PHP |
| `description` | TEXT | NULL | Purpose of the allocation |
| `source` | TEXT | NULL | Provenance, e.g. ordinance number |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` | One of `verified`, `pending`, `unverified` |
| `is_demo` | INTEGER | NOT NULL, DEFAULT 0 | 0/1 flag marking sample rows so they can be removed |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Last modification timestamp |

**Note:** `department_id` is `NOT NULL` with `ON DELETE CASCADE`. This means a budget record cannot exist without a department, and deleting a department silently removes its budget history. That is a strong behaviour and is documented in `03-DATABASE-DOCUMENTATION.md` as a recommended change (soft delete) rather than something altered here.

### 6. `expenditure_records`

The actual spending lines.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `year` | INTEGER | NOT NULL | Fiscal year. **Logical FK** to `budget_years.year` |
| `department_id` | INTEGER | **NOT NULL**, FK → `departments(id)` **ON DELETE CASCADE** | Spending department |
| `category_id` | INTEGER | NULL, FK → `expenditure_categories(id)` **ON DELETE SET NULL** | Optional classification |
| `project_id` | INTEGER | NULL, FK → `projects(id)` **ON DELETE SET NULL** | Optional link to a project. Deleting a project keeps the spending but unlinks it |
| `amount` | REAL | NOT NULL, DEFAULT 0 | Money spent, in PHP |
| `description` | TEXT | NULL | What was purchased |
| `expense_date` | TEXT | NULL | ISO date of the transaction. Nullable because some records are undated |
| `source` | TEXT | NULL | Provenance |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` | `verified` / `pending` / `unverified` |
| `is_demo` | INTEGER | NOT NULL, DEFAULT 0 | Demo-row flag |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Last modification timestamp |

### 7. `projects`

Capital or special projects, each with its own allocation and cached spend.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `name` | TEXT | NOT NULL | Project title |
| `department_id` | INTEGER | NULL, FK → `departments(id)` **ON DELETE SET NULL** | Owning department. Unlike budget records, this is nullable — a project can be unassigned |
| `year` | INTEGER | NOT NULL | Fiscal year |
| `allocated_amount` | REAL | NOT NULL, DEFAULT 0 | Project budget |
| `spent_amount` | REAL | NOT NULL, DEFAULT 0 | **Cached** sum of linked expenditures |
| `status` | TEXT | NOT NULL, DEFAULT `'Ongoing'` | Free-text status, e.g. `Ongoing`, `Completed`, `Planned` |
| `description` | TEXT | NULL | Project description |
| `start_date` | TEXT | NULL | Planned or actual start |
| `end_date` | TEXT | NULL | Planned or actual end |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` | `verified` / `pending` / `unverified` |
| `is_demo` | INTEGER | NOT NULL, DEFAULT 0 | Demo-row flag |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |
| `updated_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Last modification timestamp |

**Note on `spent_amount`:** this is a denormalised cache. It is recomputed from `expenditure_records` whenever a linked expenditure is saved, so it is self-healing rather than incrementally maintained. The alternative — computing it on every read — would be correct but slower on the projects page.

### 8. `financial_documents`

Metadata for supporting documents. The binary file is **not** stored in the database.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `title` | TEXT | NOT NULL | Document title |
| `doc_type` | TEXT | NOT NULL, DEFAULT `'PDF'` | `PDF`, `XLSX`, `DOCX`, etc. |
| `year` | INTEGER | NULL | Related fiscal year |
| `source` | TEXT | NULL | Issuing office |
| `url` | TEXT | NULL | Link to the document |
| `description` | TEXT | NULL | Summary |
| `file_size` | TEXT | NULL | Human-readable size, e.g. "104.0 KB" |
| `verification_status` | TEXT | NOT NULL, DEFAULT `'pending'` | `verified` / `pending` / `unverified` |
| `uploaded_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Registration timestamp |

### 9. `budget_calendar`

Key dates in the budget cycle.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `title` | TEXT | NOT NULL | Event name |
| `event_date` | TEXT | NOT NULL | ISO date |
| `event_type` | TEXT | NOT NULL, DEFAULT `'Budget Period'` | Category of event |
| `year` | INTEGER | NULL | Related fiscal year |
| `description` | TEXT | NULL | Details |

### 10. `activity_logs`

The audit trail. Written on every authenticated mutation.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `user_name` | TEXT | NOT NULL | **Denormalised** actor name, not a FK to `users` |
| `action` | TEXT | NOT NULL | `CREATE`, `UPDATE`, `DELETE`, `LOGIN`, `BACKUP`, `RESTORE` |
| `entity` | TEXT | NOT NULL | Table affected, e.g. `budget_records` |
| `entity_id` | TEXT | NULL | Affected row id. Stored as TEXT so non-numeric keys are possible |
| `details` | TEXT | NULL | Human-readable summary of the change |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | When the action occurred |

**Note:** `user_name` is deliberately denormalised. If it were a foreign key to `users`, deleting an administrator would either cascade-delete their audit history or be blocked. Storing the name preserves the historical fact of who did what, even after the account is gone.

### 11. `feedback`

Public submissions.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `name` | TEXT | NULL | Optional submitter name |
| `email` | TEXT | NULL | Optional contact address |
| `subject` | TEXT | **NOT NULL** | Required by the API validator |
| `message` | TEXT | NOT NULL | The feedback body |
| `status` | TEXT | NOT NULL, DEFAULT `'new'` | `new`, `read`, `resolved` |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Submission timestamp |

### 12. `backups`

A register of backup files. The files themselves live in `data/backups/`.

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `filename` | TEXT | NOT NULL | Name of the `.db` file on disk |
| `size` | TEXT | NULL | Human-readable size |
| `note` | TEXT | NULL | Optional description |
| `created_by` | TEXT | NULL | Actor name (denormalised) |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |

### 13. `reports`

Saved report definitions. **This table is an addition beyond the twelve proposed entities.**

| Attribute | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate identifier |
| `title` | TEXT | NOT NULL | Report name |
| `report_type` | TEXT | NOT NULL | Which generator to run |
| `params` | TEXT | NULL | Serialised parameters (JSON or query string) |
| `created_by` | TEXT | NULL | Actor name |
| `created_at` | TEXT | NOT NULL, DEFAULT `datetime('now')` | Creation timestamp |

## 3.2.3.5 Relationships and cardinality

Six relationships are enforced by database foreign keys; two are logical and enforced in application code.

| # | Parent | Child | Cardinality | Verb | Enforced by | On delete |
|---|---|---|---|---|---|---|
| 1 | `departments` | `budget_records` | 1 : 0..* | receives | **FK** `budget_records.department_id` | CASCADE |
| 2 | `departments` | `expenditure_records` | 1 : 0..* | incurs | **FK** `expenditure_records.department_id` | CASCADE |
| 3 | `departments` | `projects` | 1 : 0..* | owns | **FK** `projects.department_id` | SET NULL |
| 4 | `expenditure_categories` | `budget_records` | 1 : 0..* | classifies | **FK** `budget_records.category_id` | SET NULL |
| 5 | `expenditure_categories` | `expenditure_records` | 1 : 0..* | classifies | **FK** `expenditure_records.category_id` | SET NULL |
| 6 | `projects` | `expenditure_records` | 1 : 0..* | funds | **FK** `expenditure_records.project_id` | SET NULL |
| 7 | `budget_years` | `budget_records` | 1 : 0..* | covers *(logical)* | Application code | — |
| 8 | `budget_years` | `expenditure_records` | 1 : 0..* | covers *(logical)* | Application code | — |

**Why relationships 7 and 8 are logical.** `budget_records.year` and `expenditure_records.year` are plain integers, not foreign keys to `budget_years.year`. A foreign key would require every fiscal year used in a record to have a pre-existing row in `budget_years`, which would block the common workflow of entering a record for a new year before the year-level row is created. The application instead treats the year as a free-standing value and uses `budget_years` as an optional reference table for year-level totals and notes. The consequence is that a record can reference a year with no `budget_years` row; the dashboard handles this by deriving its totals from the record tables, not from `budget_years`.

**Cardinality readings, in words:**

- One department **receives zero or many** budget records; each budget record belongs to **exactly one** department.
- One department **incurs zero or many** expenditure records; each expenditure belongs to **exactly one** department.
- One department **owns zero or many** projects; each project belongs to **zero or one** department.
- One category **classifies zero or many** budget records; each budget record has **zero or one** category.
- One category **classifies zero or many** expenditure records; each expenditure has **zero or one** category.
- One project **funds zero or many** expenditure records; each expenditure belongs to **zero or one** project.
- One budget year **covers zero or many** budget records and **zero or many** expenditure records (logical).

## 3.2.3.6 Referential actions and their consequences

The `ON DELETE` behaviour is not incidental; it determines what happens when an administrator deletes a reference row.

| Delete action | Effect on `budget_records` | Effect on `expenditure_records` | Effect on `projects` |
|---|---|---|---|
| Delete a **department** | All its budget records are **deleted** | All its expenditure records are **deleted** | `department_id` set to NULL |
| Delete a **category** | `category_id` set to NULL | `category_id` set to NULL | unaffected |
| Delete a **project** | unaffected | `project_id` set to NULL | — |
| Delete a **budget year** | No effect (logical link only) | No effect | No effect |

The department cascade is the most consequential. Deleting "City Engineer's Office" removes every budget and expenditure line ever recorded for it, which changes historical totals. The admin interface shows a confirmation dialog, but the database will not stop it. `03-DATABASE-DOCUMENTATION.md` recommends a soft-delete column as a future improvement; it is **not** implemented, and this document does not claim otherwise.

## 3.2.3.7 Existing versus proposed

The project proposal named twelve entities. All twelve exist in the implemented database. The comparison:

| Proposed entity | Implemented table | Status | Notes |
|---|---|---|---|
| Users | `users` | ✅ Implemented | No `updated_at`; role column present but unused |
| Departments | `departments` | ✅ Implemented | No contact-email column |
| Budget Years | `budget_years` | ✅ Implemented | Year-level total is independent of record sums |
| Budget Records | `budget_records` | ✅ Implemented | Adds `is_demo`, `verification_status` |
| Expenditure Records | `expenditure_records` | ✅ Implemented | Adds `project_id`, `is_demo`, `verification_status` |
| Expenditure Categories | `expenditure_categories` | ✅ Implemented | Adds `color` for chart consistency |
| Projects | `projects` | ✅ Implemented | Adds cached `spent_amount` |
| Financial Documents | `financial_documents` | ✅ Implemented | Metadata only; no binary storage |
| Budget Calendar | `budget_calendar` | ✅ Implemented | Table and list view exist; no month-grid UI |
| Activity Logs | `activity_logs` | ✅ Implemented | Actor name denormalised by design |
| Feedback | `feedback` | ✅ Implemented | Adds `status` workflow |
| Backups | `backups` | ✅ Implemented | Register only; files on disk |
| *(not proposed)* | `reports` | ➕ **Additional** | Saved report definitions |

**Nothing proposed is missing.** Two proposed *capabilities* are only partially realised at the interface level even though their tables exist in full: the Budget Calendar has data and a chronological list but no month-grid calendar view, and Financial Documents stores metadata and links but does not embed a PDF viewer. These are UI gaps, not schema gaps, and are recorded as such in `02-FEATURE-AUDIT-40.md`.

**Recommended but not implemented** (listed here so the distinction from "existing" is unambiguous):

1. A `deleted_at` soft-delete column on `departments` to avoid destructive cascades.
2. `updated_at` on `users` to record profile changes.
3. A real FK from `budget_records.year` to `budget_years.year`, if the workflow were changed to require year creation first.
4. A `contact_email` column on `departments`.
5. A `documents` binary store or object-storage reference for actual file uploads.
6. A `sessions` table if server-side session revocation is needed (currently JWTs are stateless and cannot be revoked before expiry).
7. An index on `feedback.status` for the admin inbox filter.
8. A `report_runs` table if generated reports must be retained rather than regenerated.

None of these exist in the current database. They are proposals for future work.

## 3.2.3.8 Indexes

Five indexes exist, all on the columns used in `WHERE`, `JOIN`, and `ORDER BY`:

| Index | Table | Column | Supports |
|---|---|---|---|
| `idx_budget_year` | `budget_records` | `year` | Year filter, dashboard totals |
| `idx_budget_dept` | `budget_records` | `department_id` | Department filter, per-department aggregation |
| `idx_exp_year` | `expenditure_records` | `year` | Year filter, dashboard totals |
| `idx_exp_dept` | `expenditure_records` | `department_id` | Department filter, per-department aggregation |
| `idx_exp_cat` | `expenditure_records` | `category_id` | Category breakdown chart |

Primary keys are indexed automatically. The unique constraints on `users.email`, `departments.code`, `expenditure_categories.code`, and `budget_years.year` create implicit unique indexes.

## 3.2.3.9 Mermaid source

```mermaid
erDiagram
    USERS {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT role
        TEXT created_at
    }

    DEPARTMENTS {
        INTEGER id PK
        TEXT name
        TEXT code UK
        TEXT head
        TEXT description
        TEXT created_at
    }

    EXPENDITURE_CATEGORIES {
        INTEGER id PK
        TEXT name
        TEXT code UK
        TEXT color
        TEXT description
    }

    BUDGET_YEARS {
        INTEGER id PK
        INTEGER year UK
        REAL total_budget
        TEXT notes
        TEXT source
        TEXT updated_at
    }

    BUDGET_RECORDS {
        INTEGER id PK
        INTEGER year
        INTEGER department_id FK
        INTEGER category_id FK
        REAL allocated_amount
        TEXT description
        TEXT source
        TEXT verification_status
        INTEGER is_demo
        TEXT created_at
        TEXT updated_at
    }

    EXPENDITURE_RECORDS {
        INTEGER id PK
        INTEGER year
        INTEGER department_id FK
        INTEGER category_id FK
        INTEGER project_id FK
        REAL amount
        TEXT description
        TEXT expense_date
        TEXT source
        TEXT verification_status
        INTEGER is_demo
        TEXT created_at
        TEXT updated_at
    }

    PROJECTS {
        INTEGER id PK
        TEXT name
        INTEGER department_id FK
        INTEGER year
        REAL allocated_amount
        REAL spent_amount
        TEXT status
        TEXT description
        TEXT start_date
        TEXT end_date
        TEXT verification_status
        INTEGER is_demo
        TEXT created_at
        TEXT updated_at
    }

    FINANCIAL_DOCUMENTS {
        INTEGER id PK
        TEXT title
        TEXT doc_type
        INTEGER year
        TEXT source
        TEXT url
        TEXT description
        TEXT file_size
        TEXT verification_status
        TEXT uploaded_at
    }

    BUDGET_CALENDAR {
        INTEGER id PK
        TEXT title
        TEXT event_date
        TEXT event_type
        INTEGER year
        TEXT description
    }

    ACTIVITY_LOGS {
        INTEGER id PK
        TEXT user_name
        TEXT action
        TEXT entity
        TEXT entity_id
        TEXT details
        TEXT created_at
    }

    FEEDBACK {
        INTEGER id PK
        TEXT name
        TEXT email
        TEXT subject
        TEXT message
        TEXT status
        TEXT created_at
    }

    BACKUPS {
        INTEGER id PK
        TEXT filename
        TEXT size
        TEXT note
        TEXT created_by
        TEXT created_at
    }

    REPORTS {
        INTEGER id PK
        TEXT title
        TEXT report_type
        TEXT params
        TEXT created_by
        TEXT created_at
    }

    DEPARTMENTS ||--o{ BUDGET_RECORDS : "receives"
    DEPARTMENTS ||--o{ EXPENDITURE_RECORDS : "incurs"
    DEPARTMENTS ||--o{ PROJECTS : "owns"
    EXPENDITURE_CATEGORIES ||--o{ BUDGET_RECORDS : "classifies"
    EXPENDITURE_CATEGORIES ||--o{ EXPENDITURE_RECORDS : "classifies"
    PROJECTS ||--o{ EXPENDITURE_RECORDS : "funds"
    BUDGET_YEARS ||--o{ BUDGET_RECORDS : "covers (logical)"
    BUDGET_YEARS ||--o{ EXPENDITURE_RECORDS : "covers (logical)"
```

The `(logical)` suffix on the last two relationships is the diagram's way of saying "this is not a database foreign key". It is a deliberate annotation, not a typo.

---

**Related documents:** `03-DATABASE-DOCUMENTATION.md` (column-level detail and integrity rules), `07-CHAPTER-3.2.1-FLOWCHART.md` (the data-store nodes these tables back), `08-CHAPTER-3.2.2-PSEUDOCODE.md` (the procedures that read and write them).
