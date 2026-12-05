import { NextResponse } from 'next/server';
import { insertReturningId } from '@/lib/db';
import { rateLimit, clientKey } from '@/lib/rate-limit';

// 5 submissions per hour per client address.
const LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  try {
    const limit = rateLimit(clientKey(req, 'feedback'), LIMIT, WINDOW_MS);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Too many submissions. Please wait ${limit.retryAfterSeconds} seconds and try again.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    if (!subject || !message) {
      return NextResponse.json({ error: 'Subject and message are required.' }, { status: 400 });
    }
    if (subject.length > 160) {
      return NextResponse.json({ error: 'Subject must be 160 characters or fewer.' }, { status: 400 });
    }
    if (message.length > 4000) {
      return NextResponse.json({ error: 'Message must be 4000 characters or fewer.' }, { status: 400 });
    }
    const email = String(body.email || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }
    const id = await insertReturningId(
      'INSERT INTO feedback (name, email, subject, message, status) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [String(body.name || '').trim() || 'Anonymous', email, subject, message, 'new']
    );
    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: 'Could not submit feedback.' }, { status: 500 });
  }
}
