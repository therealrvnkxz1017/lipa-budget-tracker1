import { Building2, Wallet, PiggyBank, Gauge, Trophy } from 'lucide-react';
import { getYears, getDepartmentBreakdown, getDepartmentRanking, getYearSummary } from '@/lib/queries';
import { formatPeso, formatPct } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, EmptyState } from '@/components/ui';
import { DeptBarChart, UtilizationChart } from '@/components/charts';
import { YearPills } from '@/components/year-pills';
import { ExportButtons } from '@/components/query-controls';

export const dynamic = 'force-dynamic';

export default async function DepartmentsPage({ searchParams }: { searchParams: { year?: string } }) {
  const years = await getYears();
  const year = Number(searchParams.year) || years[0];
  const depts = await getDepartmentBreakdown(year);
  const ranking = await getDepartmentRanking(year);
  const summary = await getYearSummary(year);

  const active = depts.filter((d) => d.allocated > 0);
  const chartData = active.slice(0, 12).map((d) => ({ name: d.code, allocated: d.allocated, spent: d.spent }));
  const utilData = active.slice(0, 14).map((d) => ({ name: d.code, utilization: Number(d.utilization.toFixed(1)) }));
  const over = active.filter((d) => d.utilization > 100);
  const under = active.filter((d) => d.utilization > 0 && d.utilization < 80);

  const exportRows = ranking.map((d, i) => ({
    Rank: i + 1,
    Department: d.name,
    Code: d.code,
    Head: d.head || '',
    'Allocated (PHP)': d.allocated,
    'Spent (PHP)': d.spent,
    'Remaining (PHP)': d.remaining,
    'Utilization (%)': d.utilization.toFixed(2),
    Projects: d.projects,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Department Overview"
        title="Departments"
        subtitle={`Allocation, spending, remaining balance and utilization for every department in fiscal year ${year}.`}
      >
        <YearPills years={years} current={year} />
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Departments Tracked"
          value={String(active.length)}
          sub={`${depts.length} total departments in the registry`}
          icon={<Building2 className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Total Allocation"
          value={formatPeso(summary.totalBudget, true)}
          sub={`FY ${year} across all departments`}
          icon={<Wallet className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Above Allocation"
          value={String(over.length)}
          sub={over.length ? over.map((d) => d.code).join(', ') : 'No department exceeded its allocation'}
          icon={<Gauge className="h-5 w-5" />}
          tone={over.length ? 'red' : 'green'}
        />
        <StatCard
          label="Below 80% Utilization"
          value={String(under.length)}
          sub={under.length ? under.map((d) => d.code).join(', ') : 'All departments are on track'}
          icon={<PiggyBank className="h-5 w-5" />}
          tone={under.length ? 'amber' : 'green'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title="Allocated vs. Spent" subtitle={`Department comparison · FY ${year}`} className="xl:col-span-2">
          {chartData.length ? <DeptBarChart data={chartData} height={380} /> : <EmptyState title="No department allocations" />}
        </SectionCard>
        <SectionCard title="Department Spending Ranking" subtitle="Ordered by actual expenditure">
          <div className="space-y-2">
            {ranking.slice(0, 8).map((d, i) => (
              <div key={d.id} className="flex items-center gap-2.5 rounded-2xl bg-[color:var(--track)] px-3 py-2">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[10px] font-extrabold ${i === 0 ? 'bg-amber-400/25 text-amber-600 dark:text-amber-300' : 'bg-electric/15 text-royal dark:text-sky'}`}>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-semibold">{d.name}</p>
                  <p className="text-[9.5px] text-faint">{d.code}</p>
                </div>
                <span className="shrink-0 text-[10.5px] font-bold">{formatPeso(d.spent, true)}</span>
              </div>
            ))}
          </div>
          {ranking[0] && (
            <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-amber-400/10 px-3 py-2 text-[10.5px] font-semibold text-amber-700 dark:text-amber-200">
              <Trophy className="h-3.5 w-3.5" /> {ranking[0].name} spends the most in FY {year}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Budget Utilization Rate" subtitle={`Percentage of each department's allocation spent · FY ${year}`}>
        <UtilizationChart data={utilData} height={320} />
      </SectionCard>

      <SectionCard
        title="Department Allocation Tracking"
        subtitle="Allocation, expenditure, remaining balance and utilization per department"
        action={<ExportButtons rows={exportRows} filename={`lipa-departments-${year}`} />}
      >
        {active.length === 0 ? (
          <EmptyState title="No department data for this year" body="Select a different fiscal year." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Head</th>
                  <th className="text-right">Allocated</th>
                  <th className="text-right">Spent</th>
                  <th className="text-right">Remaining</th>
                  <th className="text-right">Utilization</th>
                  <th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((d) => (
                  <tr key={d.id}>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{d.name}</span>
                      <span className="ml-1.5 text-[10px] text-faint">{d.code}</span>
                    </td>
                    <td className="max-w-[160px] truncate text-[10.5px] text-faint">{d.head || '—'}</td>
                    <td className="whitespace-nowrap text-right">{formatPeso(d.allocated)}</td>
                    <td className="whitespace-nowrap text-right">{formatPeso(d.spent)}</td>
                    <td className={`whitespace-nowrap text-right font-semibold ${d.remaining < 0 ? 'text-rose-500' : ''}`}>
                      {formatPeso(d.remaining)}
                    </td>
                    <td className="text-right">
                      <span className={`chip ${d.utilization > 100 ? 'chip-red' : d.utilization > 90 ? 'chip-amber' : 'chip-green'}`}>
                        {formatPct(d.utilization)}
                      </span>
                    </td>
                    <td className="w-32">
                      <div className={`progress ${d.utilization > 100 ? 'danger' : d.utilization > 90 ? 'warn' : ''}`}>
                        <span style={{ width: `${Math.min(100, Math.max(0, d.utilization))}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {active.slice(0, 6).map((d) => (
          <div key={d.id} className="card card-hover p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold">{d.name}</p>
                <p className="text-[10px] text-faint">{d.code} · {d.projects} project{d.projects === 1 ? '' : 's'}</p>
              </div>
              <span className={`chip ${d.utilization > 100 ? 'chip-red' : d.utilization > 90 ? 'chip-amber' : 'chip-green'}`}>
                {formatPct(d.utilization)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[10.5px]">
              <div className="rounded-xl bg-[color:var(--track)] p-2">
                <p className="text-[9px] font-bold uppercase tracking-wider text-faint">Allocated</p>
                <p className="mt-0.5 font-extrabold">{formatPeso(d.allocated, true)}</p>
              </div>
              <div className="rounded-xl bg-[color:var(--track)] p-2">
                <p className="text-[9px] font-bold uppercase tracking-wider text-faint">Spent</p>
                <p className="mt-0.5 font-extrabold">{formatPeso(d.spent, true)}</p>
              </div>
            </div>
            <div className="progress mt-3">
              <span style={{ width: `${Math.min(100, Math.max(0, d.utilization))}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
