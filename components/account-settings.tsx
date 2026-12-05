'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Loader2, CheckCircle2, AlertCircle, KeyRound, UserCog } from 'lucide-react';

export function AccountSettings({ user }: { user: { name: string; email: string; role: string } }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: user.name,
    email: user.email,
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      setMsg({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');
      setMsg({ type: 'ok', text: 'Account settings saved.' });
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '', confirmPassword: '' }));
      router.refresh();
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message || 'Could not save settings.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {msg && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-[12px] ${
            msg.type === 'ok'
              ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-600 dark:text-emerald-300'
              : 'border-rose-400/30 bg-rose-400/10 text-rose-600 dark:text-rose-300'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          {msg.text}
        </div>
      )}

      <div className="card p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
            <UserCog className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold">Profile</h2>
            <p className="text-[11.5px] text-faint">Your administrator account details.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">Full Name</label>
            <input className="field" value={form.name} onChange={(e) => set('name', e.target.value)} required />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="field" value={form.email} onChange={(e) => set('email', e.target.value)} required />
          </div>
          <div>
            <label className="label">Role</label>
            <input className="field" value={user.role} disabled />
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-400/25 to-amber-600/10 text-amber-600 dark:text-amber-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold">Change Password</h2>
            <p className="text-[11.5px] text-faint">Leave blank to keep your current password.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="label">Current Password</label>
            <input type="password" className="field" value={form.currentPassword} onChange={(e) => set('currentPassword', e.target.value)} autoComplete="current-password" />
          </div>
          <div>
            <label className="label">New Password</label>
            <input type="password" className="field" value={form.newPassword} onChange={(e) => set('newPassword', e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input type="password" className="field" value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} autoComplete="new-password" />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn btn-primary !px-5 !py-2.5 text-[12.5px] disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
