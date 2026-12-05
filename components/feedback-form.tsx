'use client';

import { useState } from 'react';
import { Send, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

const SUBJECTS = [
  'General feedback',
  'Data correction',
  'Missing record',
  'Broken link or document',
  'Feature suggestion',
  'Accessibility issue',
  'Other',
];

export function FeedbackForm() {
  const [form, setForm] = useState({ name: '', email: '', subject: SUBJECTS[0], message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.subject.trim() || !form.message.trim()) {
      setError('Please choose a subject and write a message.');
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      setStatus('sent');
      setForm({ name: '', email: '', subject: SUBJECTS[0], message: '' });
    } catch (err: any) {
      setError(err.message || 'Something went wrong.');
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-6 py-12 text-center">
        <div className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <p className="text-base font-bold">Thank you for your feedback</p>
        <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-soft">
          Your message has been recorded and will be reviewed by an administrator. You can send another message if you like.
        </p>
        <button type="button" onClick={() => setStatus('idle')} className="btn btn-glass mt-4 !px-4 !py-2 text-[12px]">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="fb-name">Name (optional)</label>
          <input
            id="fb-name"
            className="field"
            placeholder="Your name"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={120}
          />
        </div>
        <div>
          <label className="label" htmlFor="fb-email">Email (optional)</label>
          <input
            id="fb-email"
            type="email"
            className="field"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            maxLength={160}
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="fb-subject">Subject</label>
        <select
          id="fb-subject"
          className="field"
          value={form.subject}
          onChange={(e) => set('subject', e.target.value)}
        >
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="fb-message">Message</label>
        <textarea
          id="fb-message"
          className="field min-h-[140px] resize-y"
          placeholder="Tell us what you think, or describe the record that needs attention…"
          value={form.message}
          onChange={(e) => set('message', e.target.value)}
          maxLength={4000}
        />
        <p className="mt-1 text-right text-[10.5px] text-faint">{form.message.length}/4000</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11.5px] text-rose-600 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-[10.5px] text-faint">Please do not include sensitive personal information.</p>
        <button type="submit" disabled={status === 'sending'} className="btn btn-primary !px-5 !py-2.5 text-[12.5px] disabled:opacity-60">
          {status === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {status === 'sending' ? 'Sending…' : 'Submit Feedback'}
        </button>
      </div>
    </form>
  );
}
