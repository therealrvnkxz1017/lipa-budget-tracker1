import { NextResponse } from 'next/server';
import { queryOne, execute, logActivity, isUniqueViolation, isForeignKeyViolation, isNotNullViolation } from '@/lib/db';
import { getEntity } from '@/lib/entities';
import { requireAdmin, unauthorized, validatePayload, hasUpdatedAt } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function PUT(req: Request, { params }: { params: { entity: string; id: string } }) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  const config = getEntity(params.entity);
  if (!config) return NextResponse.json({ error: 'Unknown entity.' }, { status: 404 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid record id.' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const existing = await queryOne<any>(`SELECT * FROM ${config.table} WHERE id = $1`, [id]);
    if (!existing) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
    // Merge incoming fields over the existing record so partial updates never null out other columns.
    const merged: Record<string, any> = {};
    for (const f of config.fields) {
      merged[f.name] = body?.[f.name] !== undefined ? body[f.name] : existing[f.name];
    }
    const { values, errors } = validatePayload(config, merged, false);
    if (errors.length) return NextResponse.json({ error: errors.join(' ') }, { status: 400 });

    const cols = config.fields.map((f) => f.name);
    const paramsArr = cols.map((c) => values[c]);
    const setSql = cols.map((c, i) => `${c} = $${i + 1}`).join(', ');
    paramsArr.push(id);
    const sql = hasUpdatedAt(config.table)
      ? `UPDATE ${config.table} SET ${setSql}, updated_at = NOW() WHERE id = $${paramsArr.length}`
      : `UPDATE ${config.table} SET ${setSql} WHERE id = $${paramsArr.length}`;

    const r = await execute(sql, paramsArr);
    if (r.rowCount === 0) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
    await logActivity(
      session.name,
      'UPDATE',
      config.singular,
      params.id,
      `Updated ${config.singular.toLowerCase()}: ${values[config.labelField] ?? ''}`
    );
    return NextResponse.json({ ok: true });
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
    return NextResponse.json({ error: 'Could not update record. ' + String(e?.message || '') }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { entity: string; id: string } }) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  const config = getEntity(params.entity);
  if (!config) return NextResponse.json({ error: 'Unknown entity.' }, { status: 404 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid record id.' }, { status: 400 });
  }

  try {
    const existing = await queryOne<any>(`SELECT * FROM ${config.table} WHERE id = $1`, [id]);
    if (!existing) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
    await execute(`DELETE FROM ${config.table} WHERE id = $1`, [id]);
    await logActivity(
      session.name,
      'DELETE',
      config.singular,
      params.id,
      `Deleted ${config.singular.toLowerCase()}: ${existing[config.labelField] ?? ''}`
    );
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (isForeignKeyViolation(e)) {
      return NextResponse.json(
        { error: 'This record is still referenced by other records and cannot be deleted.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: 'Could not delete record. ' + String(e?.message || '') }, { status: 500 });
  }
}
