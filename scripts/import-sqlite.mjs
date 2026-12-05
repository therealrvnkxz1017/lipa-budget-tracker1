#!/usr/bin/env node
// One-time, opt-in migration of data from the legacy SQLite database into
// PostgreSQL. Nothing is deleted from the SQLite file — it is opened read-only.
//
//   node scripts/import-sqlite.mjs ./data/lipa.db
//   node scripts/import-sqlite.mjs ./data/lipa.db --include-users
//   node scripts/import-sqlite.mjs ./data/lipa.db --dry-run
//
// Uses Node's built-in `node:sqlite` (Node >= 22.5) so no native module needs to
// be compiled on Render.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
const { Client } = pg;
import { loadEnv, connectionOptions } from './_env.mjs';

loadEnv();

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) || path.join('data', 'lipa.db');
const includeUsers = args.includes('--include-users');
const dryRun = args.includes('--dry-run');

const INSERT_ORDER = [
  'departments',
  'expenditure_categories',
  'budget_years',
  'projects',
  'budget_records',
  'expenditure_records',
  'financial_documents',
  'budget_calendar',
  'feedback',
  'activity_logs',
  'reports',
];
const DELETE_ORDER = [...INSERT_ORDER].reverse();

if (!fs.existsSync(file)) {
  console.error(`[lipa] SQLite file not found: ${path.resolve(file)}`);
  process.exit(1);
}

let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  console.error('[lipa] This Node version has no built-in node:sqlite (needs >= 22.5).');
  console.error('       Alternative: npm i -D better-sqlite3 and adapt the import.');
  process.exit(1);
}

const lite = new DatabaseSync(file, { readOnly: true });
const client = new Client(connectionOptions());

function sqliteTables() {
  const rows = lite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  return new Set(rows.map((r) => r.name));
}

try {
  await client.connect();
  console.log(`[lipa] Reading SQLite file: ${path.resolve(file)}`);
  const available = sqliteTables();
  console.log(`[lipa] SQLite tables found: ${[...available].join(', ') || '(none)'}`);

  const tables = INSERT_ORDER.filter((t) => available.has(t));
  if (includeUsers && available.has('users')) tables.unshift('users');

  const plan = [];
  for (const t of tables) {
    const count = lite.prepare(`SELECT COUNT(*) AS c FROM "${t}"`).get().c;
    plan.push({ table: t, count: Number(count) });
  }
  console.log('[lipa] Import plan:');
  for (const p of plan) console.log(`       ${p.table.padEnd(24)} ${p.count} row(s)`);

  if (dryRun) {
    console.log('[lipa] --dry-run supplied, nothing was written.');
    process.exit(0);
  }

  await client.query('BEGIN');
  for (const t of DELETE_ORDER) {
    if (tables.includes(t)) await client.query(`DELETE FROM ${t}`);
  }
  if (includeUsers) await client.query(`DELETE FROM users`);

  let imported = 0;
  for (const t of tables) {
    const rows = lite.prepare(`SELECT * FROM "${t}"`).all();
    if (rows.length === 0) continue;

    // Only copy columns that exist in the PostgreSQL target. Legacy files may
    // contain columns that were dropped, or lack columns that were added.
    const meta = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
      [t]
    );
    const targetCols = new Set(meta.rows.map((r) => r.column_name));
    const sourceCols = Object.keys(rows[0]);
    const cols = sourceCols.filter((c) => targetCols.has(c));
    const skipped = sourceCols.filter((c) => !targetCols.has(c));
    if (skipped.length) console.log(`       note: ${t} — skipping legacy column(s) ${skipped.join(', ')}`);
    if (cols.length === 0) {
      console.log(`       note: ${t} — no shared columns, skipped`);
      continue;
    }

    const colList = cols.map((c) => `"${c}"`).join(', ');
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(',');
    for (const r of rows) {
      const values = cols.map((c) => {
        const v = r[c];
        return v === undefined ? null : v;
      });
      await client.query(`INSERT INTO ${t} (${colList}) VALUES (${placeholders})`, values);
    }
    await client.query(
      `SELECT setval(pg_get_serial_sequence($1, 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM ${t}), 1), 1))`,
      [t]
    );
    imported += rows.length;
    console.log(`       imported ${rows.length} row(s) into ${t}`);
  }
  await client.query('COMMIT');
  console.log(`\n[lipa] Import complete — ${imported} row(s) copied into PostgreSQL.`);
  if (!includeUsers) {
    console.log('[lipa] The `users` table was left untouched so the existing administrator still works.');
    console.log('[lipa] Re-run with --include-users to copy the old accounts as well.');
  }
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('[lipa] Import failed, transaction rolled back:', err.message);
  process.exitCode = 1;
} finally {
  lite.close();
  await client.end().catch(() => {});
}
