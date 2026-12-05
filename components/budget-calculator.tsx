'use client';

import { useState } from 'react';
import { Calculator, ArrowRight } from 'lucide-react';
import { formatPeso, formatPct } from '@/lib/format';

export function BudgetCalculator({ defaultAllocated = 0, defaultSpent = 0 }: { defaultAllocated?: number; defaultSpent?: number }) {
  const [allocated, setAllocated] = useState<string>(defaultAllocated ? String(defaultAllocated) : '');
  const [spent, setSpent] = useState<string>(defaultSpent ? String(defaultSpent) : '');

  const a = Number(allocated) || 0;
  const s = Number(spent) || 0;
  const diff = a - s;
  const util = a > 0 ? (s / a) * 100 : 0;
  const over = diff < 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <label>
          <span className="label">Allocated Budget (₱)</span>
          <input
            type="number"
            min={0}
            value={allocated}
            onChange={(e) => setAllocated(e.target.value)}
            placeholder="e.g. 100000000"
            className="field !py-2.5 text-[13px]"
          />
        </label>
        <label>
          <span className="label">Actual Expenditure (₱)</span>
          <input
            type="number"
            min={0}
            value={spent}
            onChange={(e) => setSpent(e.target.value)}
            placeholder="e.g. 85000000"
            className="field !py-2.5 text-[13px]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl bg-[color:var(--track)] p-3">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-faint">Budget Difference</p>
          <p className={`mt-1 text-[15px] font-extrabold ${over ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
            {a === 0 && s === 0 ? '—' : formatPeso(diff)}
          </p>
        </div>
        <div className="rounded-2xl bg-[color:var(--track)] p-3">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-faint">Utilization Rate</p>
          <p className="mt-1 text-[15px] font-extrabold">{a > 0 ? formatPct(util) : '—'}</p>
        </div>
        <div className="rounded-2xl bg-[color:var(--track)] p-3">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-faint">Status</p>
          <p className={`mt-1 text-[13px] font-extrabold ${over ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
            {a === 0 && s === 0 ? 'Awaiting input' : over ? 'Overspent' : 'Within allocation'}
          </p>
        </div>
      </div>

      <div className={`progress ${util > 100 ? 'danger' : util > 90 ? 'warn' : ''}`}>
        <span style={{ width: `${Math.min(100, Math.max(0, util))}%` }} />
      </div>
      <p className="flex items-center gap-1.5 text-[10.5px] text-faint">
        <Calculator className="h-3 w-3" /> Remaining = Allocated − Expenditure. Utilization = Expenditure ÷ Allocated × 100.
        <ArrowRight className="h-3 w-3" />
      </p>
    </div>
  );
}
