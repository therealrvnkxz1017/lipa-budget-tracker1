import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { queryOne, execute, logActivity, isUniqueViolation } from '@/lib/db';
import { requireAdmin, unauthorized } from '@/lib/api-helpers';

export async function PUT(req: Request) {
  const session = await requireAdmin();
  if (!session) return unauthorized();
  try {
    const body = await req.json();
    const user = await queryOne<any>('SELECT * FROM users WHERE id = $1', [session.id]);
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!name || !email) return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });

    const newPassword = String(body.newPassword || '');
    if (newPassword) {
      if (newPassword.length < 8) return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
      if (!body.currentPassword || !bcrypt.compareSync(String(body.currentPassword), user.password_hash)) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      await execute('UPDATE users SET name=$1, email=$2, password_hash=$3 WHERE id=$4', [
        name,
        email,
        bcrypt.hashSync(newPassword, 10),
        session.id,
      ]);
      await logActivity(session.name, 'UPDATE', 'Account', String(session.id), 'Updated account details and password');
    } else {
      await execute('UPDATE users SET name=$1, email=$2 WHERE id=$3', [name, email, session.id]);
      await logActivity(session.name, 'UPDATE', 'Account', String(session.id), 'Updated account details');
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (isUniqueViolation(e)) return NextResponse.json({ error: 'That email is already in use.' }, { status: 400 });
    return NextResponse.json({ error: 'Could not update account.' }, { status: 500 });
  }
}
