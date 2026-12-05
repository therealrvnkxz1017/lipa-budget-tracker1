'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, Mail, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      router.push('/admin');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Login failed.');
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center">
      <div className="card overflow-hidden">
        <div className="relative bg-gradient-to-br from-royal via-royal to-midnight p-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-electric/30 blur-3xl" />
          <div className="relative">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold">Administrator Sign In</h1>
            <p className="mt-1 text-[12px] text-white/80">Manage budget records, expenditures and reports.</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-3.5 p-6">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                id="email"
                type="email"
                className="field !pl-9"
                placeholder="admin@lipabudget.gov.ph"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                id="password"
                type="password"
                className="field !pl-9"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11.5px] text-rose-600 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary w-full !py-2.5 text-[13px] disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {loading ? 'Signing in…' : 'Sign In'}
          </button>

          <div className="rounded-xl border border-[color:var(--line)] bg-[color:var(--glass-soft)] p-3 text-[11px] leading-relaxed text-soft">
            <p className="font-semibold text-ink dark:text-white">Access is restricted</p>
            <p className="mt-0.5">
              Administrator accounts are issued by the system owner. Credentials are never displayed on this page. Contact
              the administrator if you have lost access.
            </p>
          </div>

          <Link href="/" className="flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-royal dark:text-sky">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to public site
          </Link>
        </form>
      </div>
    </div>
  );
}
