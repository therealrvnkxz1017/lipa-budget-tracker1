#!/usr/bin/env node
// Verifies the PostgreSQL connection and that the expected schema exists.
// Exits non-zero when anything is missing so it can be used as a CI/deploy gate.
import pg from 'pg';
const { Client } = pg;
import { loadEnv, connectionOptions } from './_env.mjs';

loadEnv();

const EXPECTED_TABLES = [
  'users',
  'departments',
  'expenditure_categories',
  'budget_years',
  'budget_records',
  'projects',
  'expenditure_records',
  'financial_documents',
  'budget_calendar',
  'activity_logs',
  'feedback',
  'backups',
  'reports',
];

const EXPECTED_INDEXES = [
  'idx_budget_year',
  'idx_budget_dept',
  'idx_exp_year',
  'idx_exp_dept',
  'idx_exp_cat',
];

const client = new Client(connectionOptions());
let failures = 0;

function ok(msg) {
  console.log('  PASS  ' + msg);
}
function bad(msg) {
  failures++;
  console.log('  FAIL  ' + msg);
}

try {
  await client.connect();
  ok('Connected to PostgreSQL');

  const version = await client.query('SELECT version()');
  console.log('        ' + String(version.rows[0].version).split(',')[0]);

  const t = await client.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
  const present = new Set(t.rows.map((r) => r.tablename));
  for (const table of EXPECTED_TABLES) {
    if (present.has(table)) ok(`Table ${table}`);
    else bad(`Table ${table} is missing`);
  }

  const i = await client.query(`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`);
  const idx = new Set(i.rows.map((r) => r.indexname));
  for (const name of EXPECTED_INDEXES) {
    if (idx.has(name)) ok(`Index ${name}`);
    else bad(`Index ${name} is missing`);
  }

  console.log('\n  Row counts:');
  for (const table of EXPECTED_TABLES) {
    if (!present.has(table)) continue;
    const c = await client.query(`SELECT COUNT(*)::int AS c FROM ${table}`);
    console.log(`        ${table.padEnd(24)} ${c.rows[0].c}`);
  }

  const admin = await client.query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'admin'`);
  if (admin.rows[0].c > 0) ok(`Administrator account present (${admin.rows[0].c})`);
  else bad('No administrator account found — run `npm run db:init`');

  console.log('\n' + (failures === 0 ? '[lipa] Database check PASSED.' : `[lipa] Database check FAILED (${failures} problem(s)).`));
  if (failures > 0) process.exitCode = 1;
} catch (err) {
  console.error('[lipa] Database check could not run:', err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
