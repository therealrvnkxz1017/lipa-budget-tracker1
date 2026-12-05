-- =============================================================================
--  LIPA BUDGET TRACKER — PostgreSQL schema
--  Target: PostgreSQL 14+ (tested on 15.20, Neon compatible)
--
--  This file is the single source of truth for the database structure.
--  The application reads and executes it on startup (see lib/db.ts), so it is
--  safe to run repeatedly: every statement is idempotent.
--
--  Manual use:
--    psql "$DATABASE_URL" -f db/schema.sql
--
--  Type mapping notes (SQLite -> PostgreSQL):
--    INTEGER PRIMARY KEY AUTOINCREMENT  ->  SERIAL PRIMARY KEY
--    REAL                               ->  NUMERIC(16,2)
--    TEXT (datetime)                    ->  TIMESTAMPTZ
--    TEXT (YYYY-MM-DD date)             ->  DATE
--    INTEGER 0/1 flag                   ->  SMALLINT (kept for compatibility)
--
--  Date/time values are returned to the application as strings in the same
--  'YYYY-MM-DD HH:MM:SS' shape SQLite produced, so no UI code had to change.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. users — administrator accounts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'admin',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. departments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id          SERIAL PRIMARY KEY,
  name        TEXT        NOT NULL,
  code        TEXT        NOT NULL UNIQUE,
  head        TEXT,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 3. expenditure_categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenditure_categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL UNIQUE,
  color       TEXT NOT NULL DEFAULT '#278BFF',
  description TEXT
);

-- ---------------------------------------------------------------------------
-- 4. budget_years — one row per fiscal year with a declared total
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budget_years (
  id           SERIAL PRIMARY KEY,
  year         INTEGER       NOT NULL UNIQUE,
  total_budget NUMERIC(16,2) NOT NULL DEFAULT 0,
  notes        TEXT,
  source       TEXT,
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 5. budget_records — appropriations per department / category / year
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budget_records (
  id                  SERIAL PRIMARY KEY,
  year                INTEGER       NOT NULL,
  department_id       INTEGER       NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  category_id         INTEGER       REFERENCES expenditure_categories(id) ON DELETE SET NULL,
  allocated_amount    NUMERIC(16,2) NOT NULL DEFAULT 0,
  description         TEXT,
  source              TEXT,
  verification_status TEXT          NOT NULL DEFAULT 'pending',
  is_demo             SMALLINT      NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 6. projects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id                  SERIAL PRIMARY KEY,
  name                TEXT          NOT NULL,
  department_id       INTEGER       REFERENCES departments(id) ON DELETE SET NULL,
  year                INTEGER       NOT NULL,
  allocated_amount    NUMERIC(16,2) NOT NULL DEFAULT 0,
  spent_amount        NUMERIC(16,2) NOT NULL DEFAULT 0,
  status              TEXT          NOT NULL DEFAULT 'Ongoing',
  description         TEXT,
  start_date          DATE,
  end_date            DATE,
  verification_status TEXT          NOT NULL DEFAULT 'pending',
  is_demo             SMALLINT      NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 7. expenditure_records — individual disbursements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenditure_records (
  id                  SERIAL PRIMARY KEY,
  year                INTEGER       NOT NULL,
  department_id       INTEGER       NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  category_id         INTEGER       REFERENCES expenditure_categories(id) ON DELETE SET NULL,
  project_id          INTEGER       REFERENCES projects(id) ON DELETE SET NULL,
  amount              NUMERIC(16,2) NOT NULL DEFAULT 0,
  description         TEXT,
  expense_date        DATE,
  source              TEXT,
  verification_status TEXT          NOT NULL DEFAULT 'pending',
  is_demo             SMALLINT      NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 8. financial_documents — supporting source files
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financial_documents (
  id                  SERIAL PRIMARY KEY,
  title               TEXT        NOT NULL,
  doc_type            TEXT        NOT NULL DEFAULT 'PDF',
  year                INTEGER,
  source              TEXT,
  url                 TEXT,
  description         TEXT,
  file_size           TEXT,
  verification_status TEXT        NOT NULL DEFAULT 'pending',
  uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 9. budget_calendar — key dates in the budget cycle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budget_calendar (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  event_date  DATE NOT NULL,
  event_type  TEXT NOT NULL DEFAULT 'Budget Period',
  year        INTEGER,
  description TEXT
);

-- ---------------------------------------------------------------------------
-- 10. activity_logs — audit trail of administrator actions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activity_logs (
  id         SERIAL PRIMARY KEY,
  user_name  TEXT        NOT NULL,
  action     TEXT        NOT NULL,
  entity     TEXT        NOT NULL,
  entity_id  TEXT,
  details    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 11. feedback — public suggestions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
  id         SERIAL PRIMARY KEY,
  name       TEXT,
  email      TEXT,
  subject    TEXT        NOT NULL,
  message    TEXT        NOT NULL,
  status     TEXT        NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 12. backups — database snapshots stored inside the database itself
--
--  Render Free has no persistent disk, so a file-based backup would vanish on
--  the next deploy. The snapshot is therefore stored as JSONB. `size` keeps the
--  human-readable label the UI already displays.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS backups (
  id         SERIAL PRIMARY KEY,
  filename   TEXT        NOT NULL,
  size       TEXT,
  note       TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data       JSONB
);

-- ---------------------------------------------------------------------------
-- 13. reports — saved report definitions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id          SERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  report_type TEXT        NOT NULL,
  params      TEXT,
  created_by  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes (same five as the SQLite build)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_budget_year ON budget_records(year);
CREATE INDEX IF NOT EXISTS idx_budget_dept ON budget_records(department_id);
CREATE INDEX IF NOT EXISTS idx_exp_year   ON expenditure_records(year);
CREATE INDEX IF NOT EXISTS idx_exp_dept   ON expenditure_records(department_id);
CREATE INDEX IF NOT EXISTS idx_exp_cat    ON expenditure_records(category_id);

-- ---------------------------------------------------------------------------
-- Additional indexes that support the list/detail screens and the audit trail.
-- These are additive and do not change any existing behaviour.
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_budget_cat    ON budget_records(category_id);
CREATE INDEX IF NOT EXISTS idx_exp_project   ON expenditure_records(project_id);
CREATE INDEX IF NOT EXISTS idx_exp_date      ON expenditure_records(expense_date);
CREATE INDEX IF NOT EXISTS idx_projects_year ON projects(year);
CREATE INDEX IF NOT EXISTS idx_logs_created  ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
