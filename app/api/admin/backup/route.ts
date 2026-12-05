import { NextResponse } from 'next/server';
import { query, insertReturningId, logActivity } from '@/lib/db';
import { requireAdmin, unauthorized } from '@/lib/api-helpers';
import { BACKUP_TABLES } from '@/lib/backup-tables';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  try {
    const body = await req.json().catch(() => ({} as any));

    const snapshot: Record<string, any[]> = {};
    for (const table of BACKUP_TABLES) {
      snapshot[table] = await query(`SELECT * FROM ${table}`);
    }

    const payload = JSON.stringify({ version: 1, engine: 'postgresql', createdAt: new Date().toISOString(), tables: snapshot });
    const sizeBytes = Buffer.byteLength(payload, 'utf8');
    const size = sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(sizeBytes / 1024).toFixed(1)} KB`;

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `lipa-backup-${stamp}.json`;
    const note = String(body?.note || 'Manual backup').slice(0, 250);

    const id = await insertReturningId(
      `INSERT INTO backups (filename, size, note, created_by, data) VALUES ($1,$2,$3,$4,$5::jsonb) RETURNING id`,
      [filename, size, note, session.name, payload]
    );

    await logActivity(session.name, 'BACKUP', 'Database', String(id), `Created backup ${filename}`);
    return NextResponse.json({ ok: true, filename, size });
  } catch (e: any) {
    return NextResponse.json({ error: 'Backup failed. ' + String(e?.message || '') }, { status: 500 });
  }
}
