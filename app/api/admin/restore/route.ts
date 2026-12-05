import { NextResponse } from 'next/server';
import { queryOne, withTransaction, logActivity } from '@/lib/db';
import { requireAdmin, unauthorized } from '@/lib/api-helpers';
import { BACKUP_TABLES } from '@/lib/backup-tables';

export const dynamic = 'force-dynamic';

// Child tables first on delete, parent tables first on insert, so foreign keys
// are always satisfied without needing superuser-only session settings.
const DELETE_ORDER = [
  'activity_logs',
  'feedback',
  'financial_documents',
  'budget_calendar',
  'expenditure_records',
  'budget_records',
  'projects',
  'budget_years',
  'expenditure_categories',
  'departments',
  'reports',
];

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

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  try {
    const body = await req.json();
    const filename = String(body.filename || '').trim();
    if (!filename) return NextResponse.json({ error: 'Invalid backup filename.' }, { status: 400 });

    const row = await queryOne<any>('SELECT id, filename, data FROM backups WHERE filename = $1', [filename]);
    if (!row) return NextResponse.json({ error: 'Backup not found.' }, { status: 404 });
    if (!row.data) {
      return NextResponse.json(
        { error: 'This backup has no stored snapshot data and cannot be restored.' },
        { status: 400 }
      );
    }

    const snapshot = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const tables = snapshot?.tables;
    if (!tables || typeof tables !== 'object') {
      return NextResponse.json({ error: 'Backup snapshot is malformed.' }, { status: 400 });
    }

    await withTransaction(async (client) => {
      for (const t of DELETE_ORDER) {
        if ((BACKUP_TABLES as readonly string[]).includes(t)) {
          await client.query(`DELETE FROM ${t}`);
        }
      }
      for (const t of INSERT_ORDER) {
        if (!(BACKUP_TABLES as readonly string[]).includes(t)) continue;
        const rows: any[] = Array.isArray(tables[t]) ? tables[t] : [];
        if (rows.length === 0) continue;
        // Only restore columns that still exist, so snapshots taken before a
        // schema change remain restorable.
        const meta = await client.query(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
          [t]
        );
        const targetCols = new Set(meta.rows.map((r: any) => r.column_name));
        const cols = Object.keys(rows[0]).filter((c) => targetCols.has(c));
        if (cols.length === 0) continue;
        const colList = cols.map((c) => `"${c}"`).join(', ');
        for (const r of rows) {
          const placeholders = cols.map((_, i) => `$${i + 1}`).join(',');
          const values = cols.map((c) => (r[c] === undefined ? null : r[c]));
          await client.query(`INSERT INTO ${t} (${colList}) VALUES (${placeholders})`, values);
        }
        // Keep SERIAL sequences ahead of the restored ids.
        await client.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM ${t}), 1), 1))`,
          [t]
        );
      }
    });

    await logActivity(session.name, 'RESTORE', 'Database', '-', `Restored database from ${filename}`);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: 'Restore failed. ' + String(e?.message || '') }, { status: 500 });
  }
}
