import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  ChartNoAxesCombined,
  ArrowUpRight,
  Sparkles,
  Trophy,
  Receipt,
  Layers,
} from 'lucide-react';
import {
  getYears,
  getYearSummaries,
  getCategories,
  getCategoryBreakdown,
  getDepartmentRanking,
  getTopExpenditures,
  getInsights,
  getYearSummary,
} from '@/lib/queries';
import { formatPeso, formatPct } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, EmptyState } from '@/components/ui';
import { YearlyComparisonChart, MultiLineChart, CategoryPieChart } from '@/components/charts';
import { YearPills } from '@/components/year-pills';
import { ExportButtons } from '@/components/query-controls';
import { ComparisonTool } from '@/components/comparison-tool';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage({ searchParams }: { searchParams: { year?: string } }) {
  const years = await getYears();
  const year = Number(searchParams.year) || years[0];
  const summaries = await getYearSummaries();
  const summary = await getYearSummary(year);
  const prev = summaries.find((s) => s.year === year - 1);
  const categories = await getCategories();
  const catBreakdown = await getCategoryBreakdown(year);
  const ranking = await getDepartmentRanking(year);
  const topExp = await getTopExpenditures(10, year);
  const insights = await getInsights(year);

  const catByYear = await Promise.all(
    years.map(async (y) => ({ y, rows: await getCategoryBreakdown(y) }))
  );
  const points = catByYear.flatMap(({ y, rows }) =>
    rows.map((c) => ({ categoryId: c.id, year: y, allocated: c.allocated, spent: c.spent }))
  );

  const comparisonData = summaries.map((s) => ({
    year: `FY ${s.year}`,
    budget: s.totalBudget,
    expenditure: s.totalExpenditure,
  }));

  const trendData = summaries.map((s) => ({
    year: String(s.year),
    budget: s.totalBudget,
    expenditure: s.totalExpenditure,
    remaining: s.remaining,
  }));

  const growthRows = summaries.map((s, i) => {
    const p = summaries[i - 1];
    const change = p ? s.totalBudget - p.totalBudget : 0;
    const rate = p && p.totalBudget > 0 ? (change / p.totalBudget) * 100 : 0;
    return { ...s, change, rate };
  });

  const exportRows = growthRows.map((s) => ({
    'Fiscal Year': s.year,
    'Total Budget (PHP)': s.totalBudget,
    'Total Expenditure (PHP)': s.totalExpenditure,
    'Remaining (PHP)': s.remaining,
    'Utilization (%)': s.utilization.toFixed(2),
    'Annual Budget Change (PHP)': s.change,
    'Growth Rate (%)': s.rate.toFixed(2),
  }));

  const avgGrowth =
    growthRows.filter((g) => g.rate !== 0).reduce((s, g) => s + g.rate, 0) /
    Math.max(1, growthRows.filter((g) => g.rate !== 0).length);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Analytics & Comparisons"
        title="Budget Analytics"
        subtitle="Compare fiscal years, measure growth, rank departments and categories, and surface data-driven insights."
      >
        <YearPills years={years} current={year} />
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`FY ${year} Budget`}
          value={formatPeso(summary.totalBudget, true)}
          sub={`${summaries.length} fiscal years in the dataset`}
          icon={<ChartNoAxesCombined className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Average Annual Growth"
          value={formatPct(avgGrowth)}
          sub="Mean year-over-year budget change"
          icon={<TrendingUp className="h-5 w-5" />}
          tone={avgGrowth >= 0 ? 'green' : 'red'}
        />
        <StatCard
          label={`FY ${year} Utilization`}
          value={formatPct(summary.utilization)}
          sub={prev ? `FY ${year - 1}: ${formatPct(prev.utilization)}` : 'No prior year data'}
          icon={<Layers className="h-5 w-5" />}
          tone={summary.utilization > 100 ? 'red' : 'violet'}
          progress={summary.utilization}
        />
        <StatCard
          label="Largest Category"
          value={catBreakdown[0]?.code || '—'}
          sub={catBreakdown[0] ? `${formatPeso(catBreakdown[0].spent, true)} · ${formatPct(catBreakdown[0].share)} of spending` : 'No data'}
          icon={<Trophy className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard title="Yearly Budget Comparison" subtitle="Allocation vs. expenditure for every fiscal year">
          {comparisonData.length ? (
            <YearlyComparisonChart data={comparisonData} height={330} />
          ) : (
            <EmptyState title="No data available" body="Yearly comparison appears once budget records are entered." />
          )}
        </SectionCard>
        <SectionCard title="Annual Spending Trends" subtitle="Budget, expenditure and remaining balance over time">
          {trendData.length ? (
            <MultiLineChart
              data={trendData}
              height={330}
              series={[
                { key: 'budget', name: 'Budget', color: '#65B8FF' },
                { key: 'expenditure', name: 'Expenditure', color: '#1456A0' },
                { key: 'remaining', name: 'Remaining', color: '#10B981' },
              ]}
            />
          ) : (
            <EmptyState title="No data available" body="Spending trends appear once records are entered." />
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title="Budget Growth Analysis" subtitle="Annual change and growth rate" className="xl:col-span-2" action={<ExportButtons rows={exportRows} filename="lipa-growth-analysis" />}>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fiscal Year</th>
                  <th className="text-right">Budget</th>
                  <th className="text-right">Annual Change</th>
                  <th className="text-right">Growth Rate</th>
                  <th className="text-right">Expenditure</th>
                  <th className="text-right">Utilization</th>
                </tr>
              </thead>
              <tbody>
                {growthRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[12px] text-faint">
                      No data available — no fiscal year records have been entered yet.
                    </td>
                  </tr>
                )}
                {growthRows.map((g) => (
                  <tr key={g.year}>
                    <td className="font-bold">FY {g.year}</td>
                    <td className="text-right">{formatPeso(g.totalBudget)}</td>
                    <td className={`text-right ${g.change < 0 ? 'text-rose-500' : ''}`}>
                      {g.change === 0 && g.year === summaries[0].year ? '—' : `${g.change >= 0 ? '+' : ''}${formatPeso(g.change)}`}
                    </td>
                    <td className="text-right">
                      {g.year === summaries[0].year ? (
                        '—'
                      ) : (
                        <span className={`inline-flex items-center gap-1 font-semibold ${g.rate >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-500'}`}>
                          {g.rate >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {formatPct(g.rate)}
                        </span>
                      )}
                    </td>
                    <td className="text-right">{formatPeso(g.totalExpenditure)}</td>
                    <td className="text-right">{formatPct(g.utilization)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Top Spending Categories" subtitle={`FY ${year} distribution`}>
          {catBreakdown.some((c) => c.spent > 0) ? (
            <CategoryPieChart data={catBreakdown.filter((c) => c.spent > 0).map((c) => ({ name: c.code, spent: c.spent, color: c.color }))} height={260} />
          ) : (
            <EmptyState title="No data available" body="Category distribution appears once expenditures are recorded." />
          )}
          <div className="mt-2 space-y-1.5">
            {catBreakdown.slice(0, 6).map((c) => (
              <div key={c.id} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-2 truncate text-soft">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
                  {c.name}
                </span>
                <span className="font-semibold">{formatPct(c.share)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Advanced Comparison Tool" subtitle="Compare multiple categories across multiple fiscal years">
        <ComparisonTool years={years} categories={categories} points={points} />
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard title="Department Spending Ranking" subtitle={`Ordered by expenditure · FY ${year}`}>
          <div className="space-y-2">
            {ranking.length === 0 && <EmptyState title="No data available" body="Department rankings appear once records are entered." />}
            {ranking.slice(0, 10).map((d, i) => (
              <div key={d.id} className="flex items-center gap-2.5">
                <span className="w-4 shrink-0 text-right text-[10px] font-bold text-faint">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="truncate font-semibold">{d.name}</span>
                    <span className="ml-2 shrink-0 text-faint">{formatPeso(d.spent, true)}</span>
                  </div>
                  <div className="progress mt-1">
                    <span style={{ width: `${Math.min(100, Math.max(0, d.utilization))}%` }} />
                  </div>
                </div>
                <span className="w-12 shrink-0 text-right text-[10px] font-bold">{formatPct(d.utilization)}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Largest Expenditure Records" subtitle={`Single highest disbursements · FY ${year}`}>
          <div className="space-y-2">
            {topExp.length === 0 && <EmptyState title="No data available" body="No expenditure records for this fiscal year." />}
            {topExp.map((e, i) => (
              <div key={e.id} className="flex items-center gap-2.5 rounded-2xl bg-[color:var(--track)] px-3 py-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-electric/15 text-[10px] font-extrabold text-royal dark:text-sky">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-semibold">{e.description}</p>
                  <p className="truncate text-[9.5px] text-faint">{e.department} · {e.category || 'Uncategorized'}</p>
                </div>
                <span className="shrink-0 text-[10.5px] font-bold">{formatPeso(e.amount, true)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Data Insights" subtitle={`Automatically generated observations for FY ${year}`}>
        {insights.length === 0 && (
          <EmptyState title="No data available" body="Insights are generated automatically once records are entered." />
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {insights.map((ins, i) => {
            const tone: Record<string, string> = {
              blue: 'from-electric/20 to-royal/5 border-electric/25',
              green: 'from-emerald-400/20 to-emerald-600/5 border-emerald-400/25',
              amber: 'from-amber-400/20 to-amber-600/5 border-amber-400/25',
              red: 'from-rose-400/20 to-rose-600/5 border-rose-400/25',
              violet: 'from-violet-400/20 to-violet-600/5 border-violet-400/25',
            };
            return (
              <div key={i} className={`rounded-2xl border bg-gradient-to-br p-4 ${tone[ins.tone] || tone.blue}`}>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-electric" />
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-faint">Insight</span>
                </div>
                <p className="text-[12.5px] font-bold leading-snug">{ins.title}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-soft">{ins.body}</p>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href={`/departments?year=${year}`} className="card card-hover flex items-center gap-3 p-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
            <Layers className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold">Department Deep Dive</p>
            <p className="truncate text-[10.5px] text-faint">Allocation tracking and utilization</p>
          </div>
          <ArrowUpRight className="ml-auto h-4 w-4 text-faint" />
        </Link>
        <Link href={`/expenditures?year=${year}`} className="card card-hover flex items-center gap-3 p-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-400/25 to-violet-600/10 text-violet-600 dark:text-violet-300">
            <Receipt className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold">Expenditure Records</p>
            <p className="truncate text-[10.5px] text-faint">Inspect individual disbursements</p>
          </div>
          <ArrowUpRight className="ml-auto h-4 w-4 text-faint" />
        </Link>
      </div>
    </div>
  );
}
