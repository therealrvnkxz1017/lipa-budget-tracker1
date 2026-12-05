import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { queryOne, logActivity } from '@/lib/db';
import { createSession } from '@/lib/auth';
import { rateLimit, clientKey } from '@/lib/rate-limit';

// 8 attempts per 10 minutes per client address.
const LIMIT = 8;
const WINDOW_MS = 10 * 60 * 1000;

export async function POST(req: Request) {
  try {
    const limit = rateLimit(clientKey(req, 'login'), LIMIT, WINDOW_MS);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Please wait ${limit.retryAfterSeconds} seconds and try again.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }
    const user = await queryOne<any>('SELECT * FROM users WHERE email = $1', [String(email).toLowerCase().trim()]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    await createSession({ id: user.id, name: user.name, email: user.email, role: user.role });
    await logActivity(user.name, 'LOGIN', 'Session', '-', 'Administrator signed in');
    return NextResponse.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (e) {
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
