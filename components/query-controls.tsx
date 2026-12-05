'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, FileSpreadsheet, Printer, RotateCcw, Search } from 'lucide-react';

export function SelectNav({
  param,
  value,
  options,
  label,
  allLabel,
}: {
  param: string;
  value: string;
  options: { value: string; label: string }[];
  label?: string;
  allLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onChange = (v: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (v) params.set(param, v);
    else params.delete(param);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <label className="flex min-w-0 flex-col gap-1">
      {label && <span className="text-[10px] font-bold uppercase tracking-wider text-faint">{label}</span>}
      <select className="field !py-2 text-[12.5px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterSearch({ placeholder = 'Search…', value }: { placeholder?: string; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = String(fd.get('q') || '');
    const params = new URLSearchParams(searchParams.toString());
    if (q) params.set('q', q);
    else params.delete('q');
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <form onSubmit={onSubmit} className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input name="q" defaultValue={value} placeholder={placeholder} className="field !py-2 !pl-10 text-[12.5px]" />
    </form>
  );
}

export function ClearFilters({ keys }: { keys: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clear = () => {
    const params = new URLSearchParams(searchParams.toString());
    keys.forEach((k) => params.delete(k));
    router.push(`${pathname}?${params.toString()}`);
  };
  return (
    <button onClick={clear} className="btn btn-ghost !px-3 !py-2 text-[12px]" type="button">
      <RotateCcw className="h-3.5 w-3.5" /> Clear
    </button>
  );
}

function toCsv(rows: Record<string, any>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

export function ExportButtons({
  rows,
  filename,
  label = 'Export',
  showPdf = true,
}: {
  rows: Record<string, any>[];
  filename: string;
  label?: string;
  showPdf?: boolean;
}) {
  const download = (content: string, name: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => download('\ufeff' + toCsv(rows), `${filename}.csv`, 'text/csv;charset=utf-8;');

  const exportExcel = () => {
    const headers = rows.length ? Object.keys(rows[0]) : [];
    const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const table = `<table border="1"><thead><tr>${headers
      .map((h) => `<th>${esc(h)}</th>`)
      .join('')}</tr></thead><tbody>${rows
      .map((r) => `<tr>${headers.map((h) => `<td>${esc(r[h])}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>${table}</body></html>`;
    download(html, `${filename}.xls`, 'application/vnd.ms-excel');
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button onClick={exportCsv} className="btn btn-glass !px-3 !py-2 text-[12px]" type="button" title="Download CSV">
        <Download className="h-3.5 w-3.5" /> CSV
      </button>
      <button onClick={exportExcel} className="btn btn-glass !px-3 !py-2 text-[12px]" type="button" title="Download Excel">
        <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
      </button>
      {showPdf && (
        <button onClick={() => window.print()} className="btn btn-glass !px-3 !py-2 text-[12px]" type="button" title="Print / Save as PDF">
          <Printer className="h-3.5 w-3.5" /> PDF
        </button>
      )}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function PrintButton({ label = 'Print' }: { label?: string }) {
  return (
    <button onClick={() => window.print()} className="btn btn-glass !px-3.5 !py-2 text-[12px] no-print" type="button">
      <Printer className="h-3.5 w-3.5" /> {label}
    </button>
  );
}
