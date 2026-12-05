# 14 — SQLite → PostgreSQL Migration Guide

**Project:** Lipa Budget Tracker
**From:** SQLite (`better-sqlite3`) on a local file
**To:** PostgreSQL (Neon) over `DATABASE_URL`
**Version:** 2.0.0

This document explains *what* changed, *why* it changed, and *how* the change was made safely without breaking the existing application. It is written for a developer who needs to maintain or extend the project later.

---

## 1. Why the migration was necessary

The original application stored its data in a SQLite file on disk. On a developer machine that is fine. On **Render Free** it is fatal, because Render Free has **no persistent disks**. The original code did this at startup:

```ts
// OLD lib/db.ts
const DATA_DIR = process.env.LIPA_DATA_DIR || path.join(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
```

With `LIPA_DATA_DIR=/var/data` on Render, this threw:

```
EACCES: permission denied, mkdir '/var/data'
```

Even if the directory had been creatable, Render's filesystem is **ephemeral**: every deploy, restart, or wake-from-sleep would wipe the database. A file-backed database is simply not viable on the free tier.

The replacement is a **managed PostgreSQL database hosted on Neon**, reached over the network via a `DATABASE_URL` connection string. The application now performs **zero filesystem writes** for data storage.

---

## 2. What changed at a glance

| Concern | Before (SQLite) | After (PostgreSQL) |
| --- | --- | --- |
| Driver | `better-sqlite3` (native, synchronous) | `pg` / node-postgres (pure JS, asynchronous) |
| Connection | A file path on disk | `DATABASE_URL` connection string |
| API style | `db.prepare(sql).get()` / `.all()` / `.run()` | `await pool.query(sql, params)` |
| Placeholders | `?` | `$1, $2, …` |
| Auto-increment | `INTEGER PRIMARY KEY AUTOINCREMENT` | `SERIAL PRIMARY KEY` |
| Money | `REAL` | `NUMERIC(16,2)` |
| Timestamps | `TEXT` / `datetime('now')` | `TIMESTAMPTZ DEFAULT NOW()` |
| Dates | `TEXT` `'YYYY-MM-DD'` | `DATE` |
| Booleans | `INTEGER 0/1` | `SMALLINT 0/1` (kept as integer for UI parity) |
| Backups | Copy the `.db` file to `data/backups/` | JSON snapshot stored in `backups.data JSONB` |
| Initialisation | `CREATE TABLE` run inline on first connect | `db/schema.sql` applied on first connect |
| Disk usage | Required a writable directory | None |

---

## 3. The core design decision: a compatibility shim, not a rewrite

The application contained roughly 600 lines of SQL spread across `lib/queries.ts` and a dozen API routes. Rewriting every query by hand would have risked breaking any of the 38 working features. Instead the migration used a **compatibility shim** so that most existing SQL strings keep working unchanged.

### 3.1 The `toPg()` placeholder converter

`lib/db.ts` exposes a function that rewrites positional `?` placeholders into PostgreSQL's numbered `$1, $2, …` form:

```ts
function toPg(sql: string): string {
  let i = 0;
  let out = '';
  let inSingle = false;
  for (let k = 0; k < sql.length; k++) {
    const ch = sql[k];
    if (ch === "'") inSingle = !inSingle;
    if (ch === '?' && !inSingle) {
      i += 1;
      out += `$${i}`;
    } else {
      out += ch;
    }
  }
  return out;
}
```

Crucially, it **skips `?` inside single-quoted string literals**, so a literal question mark in data or in a SQL string is never mistaken for a placeholder. This makes the conversion safe.

With this shim, a legacy query such as:

```ts
query('SELECT * FROM budget_records WHERE year = ? AND department_id = ?', [2024, 3])
```

works unchanged; `toPg()` turns it into `... WHERE year = $1 AND department_id = $2` before it reaches the pool.

### 3.2 Type parsers: preserving the exact output shapes the UI expects

PostgreSQL returns types differently from SQLite. Left alone, this would have broken the UI in subtle ways:

- `NUMERIC` comes back as a **string** (`"5500000.00"`), which breaks `formatPeso()` arithmetic and Recharts.
- `DATE` comes back as a **JavaScript `Date` object**, which breaks `formatDate()` and string comparisons.
- `TIMESTAMP` comes back as a `Date`, which breaks the activity-log display.
- `BIGINT` (`COUNT(*)`) comes back as a string.

Rather than editing every component, `lib/db.ts` registers **type parsers** so PostgreSQL returns the same shapes SQLite did:

```ts
import { types } from 'pg';

types.setTypeParser(20,   (v) => Number(v));            // int8 / COUNT(*) → number
types.setTypeParser(1700, (v) => Number(v));            // numeric        → number
types.setTypeParser(1082, (v) => v);                    // date           → 'YYYY-MM-DD'
types.setTypeParser(1114, (v) => v.replace('T', ' '));  // timestamp      → 'YYYY-MM-DD HH:MM:SS'
types.setTypeParser(1184, (v) => v.replace('T', ' ').slice(0, 19)); // timestamptz
```

**Result: zero UI components needed editing.** `formatPeso`, `formatDate`, the Recharts charts, and the activity-log table all received exactly the data shapes they already understood.

---

## 4. The new `lib/db.ts`

The rewritten module is the heart of the migration. Its responsibilities:

1. **Build the connection config** from `DATABASE_URL`.
2. **Maintain a single pool** across hot reloads and serverless invocations.
3. **Initialise the schema once** (idempotently) on first use.
4. **Expose async query helpers** used by every page and route.
5. **Translate PostgreSQL error codes** into friendly application errors.
6. **Provide transaction support** for backup/restore/import.

### 4.1 Connection configuration

```ts
function connectionConfig() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');

  const parsed = new URL(url);
  // Neon appends ?sslmode=require&channel_binding=require; pg does not
  // understand channel_binding, so strip both and set ssl explicitly.
  parsed.searchParams.delete('sslmode');
  parsed.searchParams.delete('channel_binding');

  const isLocal = /(^|@)(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(url);

  return {
    connectionString: parsed.toString(),
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  };
}
```

Three details matter for Neon specifically:

- **`sslmode` is stripped** because `pg` interprets it inconsistently across versions; SSL is set explicitly instead.
- **`channel_binding` is stripped** because `pg` does not recognise it and will throw.
- **`ssl: { rejectUnauthorized: false }`** is required because Neon presents a certificate chain that Node's default trust store does not always validate. The connection is still encrypted; only certificate *pinning* is relaxed.

The `-pooler` host that Neon provides (PgBouncer) works transparently — the code detects it as a normal remote host and connects over SSL. Using the pooler is recommended on Render Free because it keeps the connection count low.

### 4.2 Pool singleton

```ts
declare global {
  var __lipaPool: Pool | undefined;
  var __lipaInit: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__lipaPool) {
    global.__lipaPool = new Pool(connectionConfig());
  }
  return global.__lipaPool;
}
```

Storing the pool on `globalThis` prevents Next.js hot-reload (in development) and repeated module evaluation (in production) from opening a new pool on every request. On Neon Free, which limits concurrent connections, this is essential.

### 4.3 One-time, retryable initialisation

```ts
async function initDb(): Promise<void> {
  if (!global.__lipaInit) {
    global.__lipaInit = runInit().catch((err) => {
      global.__lipaInit = undefined; // allow a later request to retry
      throw err;
    });
  }
  return global.__lipaInit;
}
```

`runInit()` applies `db/schema.sql` (which uses `CREATE TABLE IF NOT EXISTS` throughout) and then seeds the administrator **only if the `users` table is empty**. Because the schema is idempotent, this is safe to run on every cold start, and because the promise is cached, it only actually runs once per process.

The `catch` that clears `global.__lipaInit` is important: if the first request arrives while Neon is still waking up and the connection fails, the *next* request will retry instead of being permanently poisoned by a rejected cached promise.

### 4.4 Query helpers

```ts
export async function query<T>(sql: string, params: any[] = []): Promise<T[]> {
  await initDb();
  const res = await getPool().query(toPg(sql), params);
  return res.rows as T[];
}

export async function queryOne<T>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: any[] = []) {
  await initDb();
  const res = await getPool().query(toPg(sql), params);
  return { rowCount: res.rowCount ?? 0, rows: res.rows };
}

export async function insertReturningId(sql: string, params: any[] = []): Promise<number> {
  const row = await queryOne<{ id: number }>(sql, params);
  return Number(row?.id ?? 0);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

Every helper calls `await initDb()` first, so the schema is guaranteed to exist before any query runs — including the very first request on a brand-new Neon database.

### 4.5 Error translation

```ts
export const isUniqueViolation      = (e: any) => e?.code === '23505';
export const isForeignKeyViolation  = (e: any) => e?.code === '23503';
export const isNotNullViolation     = (e: any) => e?.code === '23502';
```

API routes use these to turn raw PostgreSQL errors into friendly 400 responses instead of leaking a 500 with a stack trace.

---

## 5. The schema (`db/schema.sql`)

The schema was **derived from the actual project**, not invented. Every table, column, constraint and index was inspected in the original SQLite code before being translated. The result is 13 tables:

```
users                  departments            expenditure_categories
budget_years           budget_records         projects
expenditure_records    financial_documents     budget_calendar
activity_logs          feedback               backups
reports
```

### 5.1 Type mapping decisions

| SQLite type | PostgreSQL type | Reason |
| --- | --- | --- |
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `SERIAL PRIMARY KEY` | Native auto-increment |
| `REAL` (money) | `NUMERIC(16,2)` | Exact decimal arithmetic; 16 digits handles any Philippine government budget |
| `TEXT` (timestamp) | `TIMESTAMPTZ DEFAULT NOW()` | Timezone-aware, server-generated |
| `TEXT` (date) | `DATE` | Real date type, returned as `'YYYY-MM-DD'` by the parser |
| `INTEGER` (boolean) | `SMALLINT` | Kept as 0/1 so the UI's truthiness checks are unchanged |
| `TEXT` (JSON) | `JSONB` | Indexable, validated JSON — used for `backups.data` |

### 5.2 Constraints preserved

- All primary keys.
- All `UNIQUE` constraints (e.g. `departments.code`, `users.email`).
- All `NOT NULL` constraints that existed before.
- All `REFERENCES` foreign keys (6 declared), with `ON DELETE` behaviour preserved.
- The 2 logical year relationships that were enforced in application code rather than by a constraint were kept as plain columns, matching the original behaviour.

### 5.3 Indexes

The 5 original indexes were recreated exactly:

```
idx_budget_year   idx_budget_dept   idx_exp_year   idx_exp_dept   idx_docs_year
```

Six additive indexes were added for query performance (`idx_budget_cat`, `idx_exp_project`, `idx_exp_date`, `idx_projects_year`, `idx_logs_created`, `idx_feedback_created`). These do not change behaviour; they only speed up reads.

### 5.4 Idempotency

Every statement in `schema.sql` uses `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`. Running it repeatedly is safe and produces no errors or duplicates. This is what makes auto-initialisation on a fresh Neon database reliable.

---

## 6. SQLite-isms that had to be rewritten by hand

The `toPg()` shim handles placeholders, but it cannot translate SQLite-specific *functions*. These were found by reading every query and were rewritten individually:

| SQLite | PostgreSQL | Where |
| --- | --- | --- |
| `datetime('now')` | `NOW()` | every INSERT/UPDATE |
| `substr(expense_date, 6, 2)` | `EXTRACT(MONTH FROM expense_date)::int` | `getMonthlyTrend` |
| `CAST(x AS INTEGER)` on a date part | `::int` cast on `EXTRACT` | `getMonthlyTrend` |
| `LIKE` (case-insensitive in SQLite) | `ILIKE` | all search filters |
| `last_insert_rowid()` | `RETURNING id` | all inserts |
| `INSERT OR REPLACE` | `INSERT … ON CONFLICT … DO UPDATE` | seeds |
| `?` repeated for the same value | a single `$1` reused | `getDepartmentBreakdown` |

Two structural fixes were also needed:

- **`UNION` subqueries** must be wrapped in an alias in PostgreSQL (`... UNION ... ) AS yrs`). Three such queries were fixed.
- **Bare `SELECT` aliases** are lower-cased by PostgreSQL unless quoted. The code normalises with `Number(r.totalbudget ?? r.totalBudget ?? 0)` so it works regardless.

---

## 7. From synchronous to asynchronous

`better-sqlite3` is synchronous: `db.prepare(sql).get()` returns a value immediately. `pg` is asynchronous: every call returns a Promise. This had three consequences.

### 7.1 `lib/queries.ts` — every function became `async`

All 24 exported functions now return Promises and `await` their queries internally. Their *signatures* are otherwise unchanged, so callers only need to add `await`.

### 7.2 Pages became async Server Components

Every page that reads data was changed from:

```tsx
export default function Page() { ... }
```

to:

```tsx
export default async function Page() { ... }
```

and every query call was prefixed with `await`. Fourteen page files were converted this way.

### 7.3 Two pages needed manual fixes

A naive "prefix everything with `await`" pass is not valid inside non-async callbacks. Two pages broke and were fixed by hand:

**`app/analytics/page.tsx`** — the naive pass produced `years.flatMap((y) => await getCategoryBreakdown(y).map(...))`, which is invalid (you cannot `await` a member access). Fixed with:

```ts
const catByYear = await Promise.all(
  years.map(async (y) => ({ y, rows: await getCategoryBreakdown(y) })),
);
const points = catByYear.flatMap(({ y, rows }) =>
  rows.map((c) => ({ categoryId: c.id, year: y, allocated: c.allocated, spent: c.spent })),
);
```

**`app/timeline/page.tsx`** — the naive pass put `await` inside a JSX `.map()` callback, which is not an async function. Fixed by precomputing all breakdowns before rendering:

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

and inside the JSX, `const { depts, cats } = breakdowns.get(s.year) ?? { depts: [], cats: [] };`.

### 7.4 Caching had to be disabled

Next.js caches Server Component output by default. With a live database that would serve stale data. Every DB-reading page and every API route now declares:

```ts
export const dynamic = 'force-dynamic';
```

This forces per-request rendering, so the dashboard always reflects the current database state.

---

## 8. Backups: from file copy to JSONB

The original backup feature copied the SQLite file:

```ts
fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, filename));
```

On Render Free there is no disk to copy to. The feature was re-implemented to store the snapshot **inside PostgreSQL**:

1. Read every table in `BACKUP_TABLES` (`lib/backup-tables.ts`).
2. Serialise to `{ version, engine: 'postgresql', createdAt, tables }`.
3. Insert into `backups (filename, size, note, created_by, data)` with `data` as `JSONB`.
4. Compute a human-readable `size` (`KB`/`MB`) so the existing Backup UI still renders.

`users` and `backups` are deliberately excluded from the snapshot: `users` because restoring password hashes across environments is dangerous, and `backups` because a backup should not contain itself.

Restore reverses the process inside a single transaction: it deletes child tables first, inserts parent tables first, copies only columns that exist in both source and target, and finally resets every sequence with `setval(pg_get_serial_sequence(...), MAX(id))` so new inserts do not collide with restored ids.

The Backup UI is unchanged — `filename`, `size`, `note`, `created_by`, `created_at` are all still present. Only the storage mechanism moved.

---

## 9. Initialisation and migration scripts

Three Node scripts were added under `scripts/`. They share `scripts/_env.mjs`, which loads `.env.local` then `.env` and builds the same connection options as `lib/db.ts`.

| Script | npm command | Purpose |
| --- | --- | --- |
| `db-init.mjs` | `npm run db:init` | Apply `db/schema.sql`, list tables and indexes, seed the admin if `users` is empty |
| `db-check.mjs` | `npm run db:check` | Assert all 13 tables and the 5 original indexes exist; print row counts; confirm an admin exists; exit non-zero on failure |
| `import-sqlite.mjs` | `npm run db:import-sqlite` | Copy data from a legacy SQLite file into PostgreSQL |

All three use `import pg from 'pg'; const { Client } = pg;` because `pg` is CommonJS.

### 9.1 The SQLite importer

`import-sqlite.mjs` uses Node 22's built-in `node:sqlite` (`DatabaseSync`) in read-only mode, so **no native compilation is required**. It supports:

- `--dry-run` — print the plan and row counts without writing anything.
- `--include-users` — also copy user accounts (off by default; the target seeds its own admin).

It imports inside a single `BEGIN … COMMIT` transaction with `ROLLBACK` on error, so a failed import leaves the target untouched. It is **column-aware**: it queries `information_schema.columns` and copies only columns present in both source and target, logging any skipped legacy columns. Finally it resets all sequences with `setval`.

The full procedure is documented in `README.md` and in `docs/13-RENDER-NEON-DEPLOYMENT.md`.

---

## 10. Security hardening done during the migration

- **No hardcoded credentials.** All secrets come from environment variables. `.env.example` contains placeholders only.
- **`.env` is git-ignored**; `.env.example` is explicitly allowed via `!.env.example`.
- **All queries are parameterised.** The `toPg()` shim converts to `$n`; no user input is ever concatenated into SQL. A SQL-injection attempt (`' OR 1=1 --`) was tested and returned an empty result set with no error.
- **Passwords are hashed with bcrypt** (cost 10), unchanged from before.
- **Admin routes and APIs require a valid session.** Verified: no cookie → 401 on APIs and 307 redirect on pages, both before login and after logout.
- **Sessions are httpOnly JWTs** (`jose`, HS256, 8-hour expiry) in a `lipa_session` cookie, so they are inaccessible to client-side JavaScript.
- **Credentials are never sent to the frontend.** The login API returns a user object without the password hash.
- **PostgreSQL errors are translated**, so raw database messages (which can reveal schema details) are not returned to clients.

---

## 11. Verification

The full test matrix is in `docs/16-TESTING-REPORT.md`. Headline results:

- `npx tsc --noEmit` — clean.
- `npm run build` — success, 33 routes.
- `npm run db:init` — 13 tables, 28 indexes, admin seeded.
- `npm run db:check` — PASS (13/13 tables, 5/5 indexes, admin present).
- 14/14 public pages and 12/12 admin pages returned 200.
- All CRUD operations, validation paths, backup/restore, settings, feedback and activity logging verified against real PostgreSQL 15.20.
- Auto-initialisation proven on a brand-new empty database.
- Legacy SQLite import proven end-to-end.

---

## 12. Rollback

If you ever need to return to SQLite:

1. Restore `lib/db.ts` from version control history (the pre-migration version).
2. Restore `lib/queries.ts` and the API routes from the same commit.
3. Restore `better-sqlite3` in `package.json` and run `npm install`.
4. Restore the `data/` directory handling in `.env.example` and `render.yaml`.

Because the migration was done in a single coherent change set, a `git revert` of the migration commit restores the previous state cleanly. The old SQLite file, if you kept a copy, remains readable by the old code.

---

*End of migration guide.*
