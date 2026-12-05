'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  HardDriveDownload,
  DatabaseBackup,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatDateTime } from '@/lib/format';

export function BackupManager({ backups }: { backups: any[] }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [target, setTarget] = useState<any | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function createBackup() {
    setCreating(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: note.trim() || 'Manual backup' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup failed.');
      setMsg({ type: 'ok', text: `Backup created: ${data.filename} (${data.size})` });
      setNote('');
      router.refresh();
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message || 'Backup failed.' });
    } finally {
      setCreating(false);
    }
  }

  async function restore() {
    if (!target) return;
    setRestoring(target.filename);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: target.filename }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed.');
      setMsg({ type: 'ok', text: `Database restored from ${target.filename}.` });
      setTarget(null);
      router.refresh();
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message || 'Restore failed.' });
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div className="space-y-5">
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
        <div className="mb-3 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
            <HardDriveDownload className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold">Create a Backup</h2>
            <p className="text-[11.5px] text-faint">Snapshot the entire database to a timestamped file.</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className="field flex-1"
            placeholder="Optional note (e.g. before bulk import)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={160}
          />
          <button type="button" onClick={createBackup} disabled={creating} className="btn btn-primary !px-4 !py-2.5 text-[12.5px] disabled:opacity-60">
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseBackup className="h-4 w-4" />}
            {creating ? 'Creating…' : 'Create Backup'}
          </button>
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-bold">Backup History</h2>
            <p className="text-[11.5px] text-faint">{backups.length} stored backup{backups.length === 1 ? '' : 's'}.</p>
          </div>
          <span className="chip chip-amber">Restore is destructive</span>
        </div>

        {backups.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[color:var(--line)] px-6 py-12 text-center">
            <DatabaseBackup className="mb-3 h-8 w-8 text-faint" />
            <p className="text-sm font-semibold">No backups yet</p>
            <p className="mt-1 text-xs text-faint">Create your first backup above.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {backups.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color:var(--line)] px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-electric/15 text-royal dark:text-sky">
                    <DatabaseBackup className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold">{b.filename}</p>
                    <p className="text-[10.5px] text-faint">
                      {b.size || '—'} · {formatDateTime(b.created_at)} · {b.created_by || '—'} · {b.note || 'Manual backup'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTarget(b)}
                  className="btn btn-glass !px-3 !py-1.5 text-[11px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-5">
            <div className="mb-3 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-500/15 text-rose-500">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold">Restore this backup?</h3>
                <p className="text-[11.5px] text-faint">Current data will be replaced.</p>
              </div>
            </div>
            <p className="mb-2 rounded-xl border border-[color:var(--line)] bg-[color:var(--glass-soft)] px-3 py-2 text-[12px] text-soft">
              {target.filename}
            </p>
            <p className="mb-4 text-[11.5px] leading-relaxed text-rose-600 dark:text-rose-300">
              This will overwrite all current budget records, expenditures, departments, projects, documents, feedback and logs with
              the contents of this backup. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setTarget(null)} className="btn btn-ghost !px-4 !py-2 text-[12px]">
                <X className="h-4 w-4" /> Cancel
              </button>
              <button type="button" onClick={restore} disabled={!!restoring} className="btn btn-danger !px-4 !py-2 text-[12px] disabled:opacity-60">
                {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                {restoring ? 'Restoring…' : 'Restore Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
