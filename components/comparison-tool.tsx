'use client';

import { useMemo, useState } from 'react';
import { CategoryComparisonChart } from './charts';
import { formatPeso } from '@/lib/format';

type Cat = { id: number; name: string; code: string; color: string };
type Point = { categoryId: number; year: number; allocated: number; spent: number };

export function ComparisonTool({
  years,
  categories,
  points,
}: {
  years: number[];
  categories: Cat[];
  points: Point[];
}) {
  const [metric, setMetric] = useState<'spent' | 'allocated'>('spent');
  const [selectedYears, setSelectedYears] = useState<number[]>(years.slice(-3));
  const [selectedCats, setSelectedCats] = useState<number[]>(
    categories
      .map((c) => ({
        id: c.id,
        total: points.filter((p) => p.categoryId === c.id).reduce((s, p) => s + p.spent, 0),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 4)
      .map((c) => c.id)
  );

  const toggleYear = (y: number) =>
    setSelectedYears((prev) => (prev.includes(y) ? prev.filter((x) => x !== y) : [...prev, y].sort((a, b) => a - b)));
  const toggleCat = (id: number) =>
    setSelectedCats((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const chartData = useMemo(() => {
    return categories
      .filter((c) => selectedCats.includes(c.id))
      .map((c) => {
        const row: any = { name: c.code };
        selectedYears.forEach((y) => {
          const p = points.find((pt) => pt.categoryId === c.id && pt.year === y);
          row[`y${y}`] = p ? p[metric] : 0;
        });
        return row;
      });
  }, [categories, selectedCats, selectedYears, points, metric]);

  const series = selectedYears.map((y, i) => ({
    key: `y${y}`,
    name: `FY ${y}`,
    color: ['#278BFF', '#1456A0', '#65B8FF', '#7C3AED', '#0EA5E9', '#F59E0B', '#10B981'][i % 7],
  }));

  const totals = selectedCats.map((id) => {
    const cat = categories.find((c) => c.id === id);
    const total = points.filter((p) => p.categoryId === id && selectedYears.includes(p.year)).reduce((s, p) => s + p[metric], 0);
    return { cat, total };
  });
  const grand = totals.reduce((s, t) => s + t.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-[color:var(--line)] bg-[color:var(--track)] p-0.5">
          {(['spent', 'allocated'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold capitalize transition-colors ${
                metric === m ? 'bg-white text-royal shadow-sm dark:bg-white/15 dark:text-sky' : 'text-faint'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => toggleYear(y)}
              className={`chip transition-all ${selectedYears.includes(y) ? 'chip-blue' : 'opacity-50'}`}
            >
              FY {y}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => toggleCat(c.id)}
            className={`chip transition-all ${selectedCats.includes(c.id) ? 'chip-blue' : 'opacity-45'}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
            {c.code}
          </button>
        ))}
      </div>

      {selectedCats.length === 0 || selectedYears.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[color:var(--line)] px-4 py-8 text-center text-[12px] text-faint">
          Select at least one category and one fiscal year to compare.
        </p>
      ) : (
        <>
          <CategoryComparisonChart data={chartData} series={series} height={340} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {totals.map(({ cat, total }) => (
              <div key={cat?.id} className="rounded-2xl bg-[color:var(--track)] p-3">
                <p className="flex items-center gap-1.5 truncate text-[10.5px] font-semibold text-soft">
                  <span className="h-2 w-2 rounded-full" style={{ background: cat?.color }} />
                  {cat?.name}
                </p>
                <p className="mt-1 text-[15px] font-extrabold">{formatPeso(total, true)}</p>
                <p className="text-[9.5px] text-faint">{grand ? ((total / grand) * 100).toFixed(1) : '0'}% of selection</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
