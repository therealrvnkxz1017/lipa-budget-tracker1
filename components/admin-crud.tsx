'use client';

import { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Inbox,
} from 'lucide-react';
import type { Field } from '@/lib/entities';

type OptionMap = Record<string, { value: string; label: string }[]>;

export function AdminCrudTable({
  entityKey,
  singular,
  plural,
  fields,
  labelField,
  initialRows,
  options,
}: {
  entityKey: string;
  singular: string;
  plural: string;
  fields: Field[];
  labelField: string;
  initialRows: any[];
  options: OptionMap;
}) {
  const [rows, setRows] = useState<any[]>(initialRows);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const tableFields = fields.filter((f) => !f.hideInTable);

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((r) =>
      Object.values(r).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
    );
  }, [rows, query]);

  function optionLabel(field: Field, value: any) {
    if (value === null || value === undefined || value === '') return '—';
    if (field.type === 'select') {
      const opts = field.options || (field.optionSource ? options[field.optionSource] : undefined) || [];
      const found = opts.find((o) => String(o.value) === String(value));
      return found ? found.label : String(value);
    }
    return String(value);
  }

  function openCreate() {
    const blank: Record<string, any> = {};
    for (const f of fields) blank[f.name] = '';
    setForm(blank);
    setEditing(null);
    setError('');
    setModal('create');
  }

  function openEdit(row: any) {
    const data: Record<string, any> = {};
    for (const f of fields) data[f.name] = row[f.name] ?? '';
    setForm(data);
    setEditing(row);
    setError('');
    setModal('edit');
  }

  function closeModal() {
    setModal(null);
    setEditing(null);
    setError('');
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/admin/${entityKey}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setRows(data.rows || []);
    } finally {
      setRefreshing(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    // client-side required validation
    for (const f of fields) {
      if (f.required && String(form[f.name] ?? '').trim() === '') {
        setError(`${f.label} is required.`);
        return;
      }
    }
    setSaving(true);
    try {
      const url = editing ? `/api/admin/${entityKey}/${editing.id}` : `/api/admin/${entityKey}`;
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save.');
      setToast(editing ? `${singular} updated` : `${singular} created`);
      closeModal();
      await refresh();
      setTimeout(() => setToast(''), 2600);
    } catch (err: any) {
      setError(err.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/${entityKey}/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete.');
      setToast(`${singular} deleted`);
      setDeleteTarget(null);
      await refresh();
      setTimeout(() => setToast(''), 2600);
    } catch (err: any) {
      setToast(err.message || 'Could not delete.');
      setTimeout(() => setToast(''), 3000);
    } finally {
      setDeleting(false);
    }
  }

  function renderCell(field: Field, row: any) {
    const v = row[field.name];
    if (field.type === 'color') {
      return (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: v || '#ccc' }} />
          <span className="font-mono text-[11px]">{v || '—'}</span>
        </span>
      );
    }
    if (field.type === 'number') {
      if (v === null || v === undefined || v === '') return <span className="text-faint">—</span>;
      return <span className="tabular-nums">{Number(v).toLocaleString()}</span>;
    }
    if (field.type === 'select') return optionLabel(field, v);
    if (field.type === 'textarea') {
      const s = String(v ?? '');
      return <span className="line-clamp-2 max-w-[280px] text-soft">{s || '—'}</span>;
    }
    return <span className="line-clamp-1 max-w-[220px]">{v === null || v === undefined || v === '' ? '—' : String(v)}</span>;
  }

  return (
    <div className="card p-5">
      {/* toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            className="field !py-2 !pl-9 text-[12.5px]"
            placeholder={`Search ${plural.toLowerCase()}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-faint sm:inline">{filtered.length} of {rows.length}</span>
          <button type="button" onClick={refresh} className="btn btn-glass !px-3 !py-2 text-[12px]" title="Refresh">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button type="button" onClick={openCreate} className="btn btn-primary !px-3.5 !py-2 text-[12px]">
            <Plus className="h-3.5 w-3.5" /> New {singular}
          </button>
        </div>
      </div>

      {toast && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[11.5px] text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[color:var(--line)] px-6 py-12 text-center">
          <Inbox className="mb-3 h-8 w-8 text-faint" />
          <p className="text-sm font-semibold">No {plural.toLowerCase()} found</p>
          <p className="mt-1 text-xs text-faint">{query ? 'Try a different search term.' : 'Create the first record to get started.'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                {tableFields.map((f) => (
                  <th key={f.name}>{f.label}</th>
                ))}
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  {tableFields.map((f) => (
                    <td key={f.name} className={f.name === labelField ? 'font-semibold' : ''}>
                      {renderCell(f, row)}
                    </td>
                  ))}
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-royal transition hover:bg-electric/10 dark:text-sky"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 transition hover:bg-rose-500/10"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* create/edit modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-midnight/50 p-4 backdrop-blur-sm">
          <div className="card my-8 w-full max-w-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[15px] font-bold">
                {editing ? `Edit ${singular}` : `New ${singular}`}
              </h3>
              <button type="button" onClick={closeModal} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={save} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {fields.map((f) => {
                  const wide = f.type === 'textarea';
                  return (
                    <div key={f.name} className={wide ? 'sm:col-span-2' : ''}>
                      <label className="label">
                        {f.label} {f.required && <span className="text-rose-500">*</span>}
                      </label>
                      {f.type === 'textarea' ? (
                        <textarea
                          className="field min-h-[80px] resize-y"
                          value={form[f.name] ?? ''}
                          placeholder={f.placeholder}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                        />
                      ) : f.type === 'select' ? (
                        <>
                        <select
                          className="field"
                          value={form[f.name] ?? ''}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                        >
                          <option value="">— Select —</option>
                          {(f.options || (f.optionSource ? options[f.optionSource] : undefined) || []).map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                        {(f.options || (f.optionSource ? options[f.optionSource] : undefined) || []).length === 0 && (
                          <p className="mt-1 text-[10.5px] text-amber-600 dark:text-amber-300">
                            No options available yet. Add one in the related section first (e.g. Departments or Categories).
                          </p>
                        )}
                        </>
                      ) : f.type === 'color' ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            className="h-9 w-12 cursor-pointer rounded-lg border border-[color:var(--line)] bg-transparent"
                            value={form[f.name] || '#278BFF'}
                            onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                          />
                          <input
                            className="field"
                            value={form[f.name] ?? ''}
                            placeholder="#278BFF"
                            onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                          />
                        </div>
                      ) : (
                        <input
                          type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
                          className="field"
                          value={form[f.name] ?? ''}
                          placeholder={f.placeholder}
                          min={f.min}
                          step={f.step}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11.5px] text-rose-600 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[color:var(--line)] pt-3.5">
                <button type="button" onClick={closeModal} className="btn btn-ghost !px-4 !py-2 text-[12px]">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary !px-4 !py-2 text-[12px] disabled:opacity-60">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-5">
            <div className="mb-3 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-500/15 text-rose-500">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold">Delete {singular}?</h3>
                <p className="text-[11.5px] text-faint">This action cannot be undone.</p>
              </div>
            </div>
            <p className="mb-4 rounded-xl border border-[color:var(--line)] bg-[color:var(--glass-soft)] px-3 py-2 text-[12px] text-soft">
              {String(deleteTarget[labelField] ?? `Record #${deleteTarget.id}`)}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn btn-ghost !px-4 !py-2 text-[12px]">
                Cancel
              </button>
              <button type="button" onClick={confirmDelete} disabled={deleting} className="btn btn-danger !px-4 !py-2 text-[12px] disabled:opacity-60">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
