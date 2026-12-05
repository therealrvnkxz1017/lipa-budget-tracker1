#!/usr/bin/env node
// Creates every table, index and constraint required by the Lipa Budget Tracker.
// Safe to run repeatedly: the schema uses CREATE TABLE IF NOT EXISTS / CREATE INDEX
// IF NOT EXISTS, and the administrator seed uses ON CONFLICT DO NOTHING.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
const { Client } = pg;
import { loadEnv, connectionOptions } from './_env.mjs';

loadEnv();

const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
if (!fs.existsSync(schemaPath)) {
  console.error(`[lipa] schema.sql not found at ${schemaPath}`);
  process.exit(1);
}

const sql = fs.readFileSync(schemaPath, 'utf8');
const client = new Client(connectionOptions());

try {
  await client.connect();
  console.log('[lipa] Connected to PostgreSQL.');
  await client.query(sql);
  console.log('[lipa] Schema applied successfully.');

  const { rows } = await client.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
  );
  console.log(`[lipa] Tables present (${rows.length}):`);
  for (const r of rows) console.log('       - ' + r.tablename);

  const idx = await client.query(
    `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY indexname`
  );
  console.log(`[lipa] Indexes present (${idx.rows.length}).`);

  // Seed the default administrator only when no account exists at all.
  const before = await client.query('SELECT COUNT(*)::int AS c FROM users');
  if (before.rows[0].c === 0) {
    const bcrypt = (await import('bcryptjs')).default;
    const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'LipaAdmin2025!', 10);
    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      ['City Budget Administrator', 'admin@lipabudget.gov.ph', hash]
    );
    console.log('[lipa] Seeded the default administrator account.');
  }
  const users = await client.query('SELECT COUNT(*)::int AS c FROM users');
  console.log(`[lipa] Administrator accounts: ${users.rows[0].c}`);
} catch (err) {
  console.error('[lipa] Initialization failed:', err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
