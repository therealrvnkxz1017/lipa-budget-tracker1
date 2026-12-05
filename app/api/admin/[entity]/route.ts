import { NextResponse } from 'next/server';
import { query, insertReturningId, logActivity, isUniqueViolation, isForeignKeyViolation, isNotNullViolation } from '@/lib/db';
import { getEntity } from '@/lib/entities';
import { requireAdmin, unauthorized, validatePayload, hasUpdatedAt } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { entity: string } }) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  const config = getEntity(params.entity);
  if (!config) return NextResponse.json({ error: 'Unknown entity.' }, { status: 404 });
  try {
    const rows = await query(`${config.listQuery} ORDER BY ${config.defaultOrder}`);
    return NextResponse.json({ rows });
  } catch (e: any) {
    return NextResponse.json({ error: 'Could not load records. ' + String(e?.message || '') }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { entity: string } }) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  const config = getEntity(params.entity);
  if (!config) return NextResponse.json({ error: 'Unknown entity.' }, { status: 404 });

  try {
    const body = await req.json();
    const { values, errors } = validatePayload(config, body, false);
    if (errors.length) return NextResponse.json({ error: errors.join(' ') }, { status: 400 });

    const cols = config.fields.map((f) => f.name);
    const paramsArr = cols.map((c) => values[c]);
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(',');
    const sql = hasUpdatedAt(config.table)
      ? `INSERT INTO ${config.table} (${cols.join(',')}, updated_at) VALUES (${placeholders}, NOW()) RETURNING id`
      : `INSERT INTO ${config.table} (${cols.join(',')}) VALUES (${placeholders}) RETURNING id`;

    const id = await insertReturningId(sql, paramsArr);
    await logActivity(
      session.name,
      'CREATE',
      config.singular,
      String(id),
      `Created ${config.singular.toLowerCase()}: ${values[config.labelField] ?? ''}`
    );
    return NextResponse.json({ ok: true, id });
  } catch (e: any) {
    if (isUniqueViolation(e)) {
      return NextResponse.json({ error: 'A record with this unique value already exists.' }, { status: 400 });
    }
    if (isForeignKeyViolation(e)) {
      return NextResponse.json({ error: 'A referenced record does not exist.' }, { status: 400 });
    }
    if (isNotNullViolation(e)) {
      return NextResponse.json({ error: 'A required field is missing.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Could not save record. ' + String(e?.message || '') }, { status: 500 });
  }
}
