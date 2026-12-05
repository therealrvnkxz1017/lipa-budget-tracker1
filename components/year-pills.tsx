'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function YearPills({ years, current }: { years: number[]; current: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const go = (y: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('year', String(y));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="no-print flex items-center gap-1 overflow-x-auto rounded-full border border-[color:var(--glass-border)] bg-[color:var(--glass)] p-1 backdrop-blur-xl">
      {years.map((y) => (
        <button
          key={y}
          onClick={() => go(y)}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-all ${
            y === current
              ? 'bg-gradient-to-br from-electric to-royal text-white shadow-[0_8px_18px_-8px_rgba(39,139,255,0.9)]'
              : 'text-soft hover:bg-[color:var(--track)]'
          }`}
        >
          FY {y}
        </button>
      ))}
    </div>
  );
}
