import fs from 'fs';
import path from 'path';
import { Pool, PoolClient, types } from 'pg';
import bcrypt from 'bcryptjs';

/* =============================================================================
 * PostgreSQL connection layer
 *
 * Replaces better-sqlite3. The application previously used the synchronous
 * better-sqlite3 API (`db.prepare(sql).all(...)`). Every call site has been
 * converted to the async helpers below, which keep the same `?` placeholder
 * style so the SQL itself did not have to be rewritten.
 * ========================================================================== */

/* -----------------------------------------------------------------------------
 * Type parsers
 *
 * node-postgres returns BIGINT and NUMERIC as strings and DATE/TIMESTAMP as JS
 * Date objects. Both would break the existing formatting helpers, which expect
 * plain numbers and 'YYYY-MM-DD HH:MM:SS' strings. These parsers restore the
 * exact shapes SQLite produced, so no UI component needed changing.
 * -------------------------------------------------------------------------- */
types.setTypeParser(20, (v: string) => Number(v)); // int8    -> number
types.setTypeParser(1700, (v: string) => Number(v)); // numeric -> number
types.setTypeParser(1082, (v: string) => v); // date    -> 'YYYY-MM-DD'
types.setTypeParser(1114, (v: string) => v); // timestamp -> 'YYYY-MM-DD HH:MM:SS'
types.setTypeParser(1184, (v: string) => v.slice(0, 19).replace('T', ' ')); // timestamptz

declare global {
  // eslint-disable-next-line no-var
  var __lipaPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __lipaInit: Promise<void> | undefined;
}

/**
 * Build the connection config, removing parameters that node-postgres handles
 * itself (`sslmode`, `channel_binding`) so our explicit `ssl` option wins.
 */
function connectionConfig() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      'DATABASE_URL is not set. Add your Neon PostgreSQL connection string to the environment ' +
        '(for example: postgresql://user:password@host/dbname?sslmode=require).'
    );
  }

  let cleaned = raw;
  try {
    const url = new URL(raw);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('channel_binding');
    cleaned = url.toString();
  } catch {
    /* Not a parseable URL — pass it through untouched. */
  }

  const isLocal = /(^|@)(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(raw);
  const sslDisabled = /sslmode=disable/.test(raw) || isLocal || process.env.PGSSL === 'disable';

  return {
    connectionString: cleaned,
    ssl: sslDisabled ? undefined : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  };
}

export function getPool(): Pool {
  if (!global.__lipaPool) {
    const pool = new Pool(connectionConfig());
    pool.on('error', (err) => {
      console.error('[lipa] idle PostgreSQL client error:', err.message);
    });
    global.__lipaPool = pool;
  }
  return global.__lipaPool;
}

/* -----------------------------------------------------------------------------
 * Placeholder conversion:  ?  ->  $1, $2, $3 ...
 * Skips anything inside single- or double-quoted literals.
 * -------------------------------------------------------------------------- */
export function toPg(sql: string): string {
  let out = '';
  let index = 0;
  let param = 0;
  let inSingle = false;
  let inDouble = false;

  while (index < sql.length) {
    const ch = sql[index];

    if (inSingle) {
      out += ch;
      if (ch === "'") {
        if (sql[index + 1] === "'") {
          out += "'";
          index += 2;
          continue;
        }
        inSingle = false;
      }
      index += 1;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (ch === '"') inDouble = false;
      index += 1;
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      out += ch;
      index += 1;
      continue;
    }

    if (ch === '"') {
      inDouble = true;
      out += ch;
      index += 1;
      continue;
    }

    if (ch === '?') {
      param += 1;
      out += `$${param}`;
      index += 1;
      continue;
    }

    out += ch;
    index += 1;
  }

  return out;
}

/* -----------------------------------------------------------------------------
 * Schema loading
 * -------------------------------------------------------------------------- */
function readSchema(): string {
  const candidates = [
    path.join(process.cwd(), 'db', 'schema.sql'),
    path.join(process.cwd(), '..', 'db', 'schema.sql'),
    path.join(process.cwd(), 'lipa-budget-tracker', 'db', 'schema.sql'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate, 'utf8');
  }
  throw new Error(
    `Could not find db/schema.sql (looked in: ${candidates.join(', ')}). ` +
      'The file must be deployed alongside the application.'
  );
}

/* -----------------------------------------------------------------------------
 * Initialisation — idempotent, safe to call on every request
 * -------------------------------------------------------------------------- */
async function seedAdministrator(): Promise<void> {
  const pool = getPool();
  const { rows } = await pool.query<{ c: number }>('SELECT COUNT(*)::int AS c FROM users');
  if ((rows[0]?.c ?? 0) > 0) return;

  const email = 'admin@lipabudget.gov.ph';
  const hash = bcrypt.hashSync('LipaAdmin2025!', 10);
  try {
    await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING',
      ['City Budget Administrator', email, hash, 'admin']
    );
  } catch (err: any) {
    // Two instances starting at once can race here; the unique index resolves it.
    if (err?.code !== '23505') throw err;
  }
}

async function runInit(): Promise<void> {
  const pool = getPool();
  await pool.query(readSchema());
  await seedAdministrator();
}

export function initDb(): Promise<void> {
  if (!global.__lipaInit) {
    global.__lipaInit = runInit().catch((err) => {
      // Reset so a later request can retry after a transient failure.
      global.__lipaInit = undefined;
      throw err;
    });
  }
  return global.__lipaInit;
}

/* -----------------------------------------------------------------------------
 * Query helpers
 * -------------------------------------------------------------------------- */
export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  await initDb();
  const result = await getPool().query(toPg(sql), params);
  return result.rows as T[];
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function execute(
  sql: string,
  params: any[] = []
): Promise<{ rowCount: number; rows: any[] }> {
  await initDb();
  const result = await getPool().query(toPg(sql), params);
  return { rowCount: result.rowCount ?? 0, rows: result.rows };
}

/** INSERT ... RETURNING id — replaces better-sqlite3's lastInsertRowid. */
export async function insertReturningId(sql: string, params: any[] = []): Promise<number> {
  const rows = await query<{ id: number }>(sql, params);
  return rows[0]?.id;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await initDb();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore rollback failure */
    }
    throw err;
  } finally {
    client.release();
  }
}

/* -----------------------------------------------------------------------------
 * Error classification — SQLite used message matching, PostgreSQL uses codes
 * -------------------------------------------------------------------------- */
export function isUniqueViolation(err: any): boolean {
  return (
    err?.code === '23505' ||
    /UNIQUE constraint failed|duplicate key value/i.test(String(err?.message || ''))
  );
}

export function isForeignKeyViolation(err: any): boolean {
  return (
    err?.code === '23503' ||
    /FOREIGN KEY constraint failed|violates foreign key/i.test(String(err?.message || ''))
  );
}

export function isNotNullViolation(err: any): boolean {
  return (
    err?.code === '23502' ||
    /NOT NULL constraint failed|null value in column/i.test(String(err?.message || ''))
  );
}

/* -----------------------------------------------------------------------------
 * Activity log
 * -------------------------------------------------------------------------- */
export async function logActivity(
  userName: string,
  action: string,
  entity: string,
  entityId: string | number,
  details: string
): Promise<void> {
  try {
    await execute(
      'INSERT INTO activity_logs (user_name, action, entity, entity_id, details) VALUES (?,?,?,?,?)',
      [userName, action, entity, String(entityId), details]
    );
  } catch (err: any) {
    // Logging must never break the operation that triggered it.
    console.error('[lipa] activity log failed:', err?.message || err);
  }
}

export async function closePool(): Promise<void> {
  if (global.__lipaPool) {
    await global.__lipaPool.end();
    global.__lipaPool = undefined;
    global.__lipaInit = undefined;
  }
}
