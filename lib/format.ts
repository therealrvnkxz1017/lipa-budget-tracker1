export function formatPeso(n: number | null | undefined, compact = false): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  if (compact) {
    const abs = Math.abs(n);
    if (abs >= 1_000_000_000) return `₱${(n / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `₱${(n / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `₱${(n / 1_000).toFixed(0)}K`;
    return `₱${n.toFixed(2)}`;
  }
  return `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-PH');
}

export function formatPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n) || !Number.isFinite(n)) return '—';
  return `${n.toFixed(digits)}%`;
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return '—';
  const date = new Date(d.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(d: string | null | undefined): string {
  if (!d) return '—';
  const date = new Date(d.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function statusClass(status: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'verified' || s === 'completed' || s === 'resolved') return 'chip-green';
  if (s === 'pending' || s === 'ongoing' || s === 'reviewed' || s === 'new') return 'chip-amber';
  if (s === 'unverified' || s === 'cancelled' || s === 'delayed') return 'chip-red';
  return 'chip';
}

export function statusLabel(status: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'verified') return 'Verified';
  if (s === 'pending') return 'Pending Verification';
  if (s === 'unverified') return 'Unverified';
  return status;
}

export function titleCase(s: string): string {
  return s.replace(/\w\S*/g, (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
}
