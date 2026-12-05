import Link from 'next/link';
import {
  Wallet,
  Receipt,
  PiggyBank,
  Gauge,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowRight,
  Building2,
  Tags,
  CalendarDays,
  CircleCheck,
  CircleAlert,
  CircleHelp,
} from 'lucide-react';
import {
  getYears,
  getYearSummary,
  getYearSummaries,
  getDepartmentBreakdown,
  getCategoryBreakdown,
  getMonthlyTrend,
  getRecentRecords,
  getVerificationBreakdown,
  getTopExpenditures,
  getCalendar,
} from '@/lib/queries';
import { formatPeso, formatPct, formatDateTime, statusClass } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, Badge, EmptyState, InfoNote } from '@/components/ui';
import { DeptBarChart, CategoryPieChart, TrendAreaChart, UtilizationChart } from '@/components/charts';
import { YearPills } from '@/components/year-pills';
import { ExportButtons } from '@/components/query-controls';
import { BudgetCalculator } from '@/components/budget-calculator';

export const dynamic = 'force-dynamic';

export default async function DashboardPage({ searchParams }: { searchParams: { year?: string } }) {
  const years = await getYears();
  const year = Number(searchParams.year) || years[0];
  const summaries = await getYearSummaries();
  const summary = await getYearSummary(year);
  const prev = summaries.find((s) => s.year === year - 1);
  const depts = await getDepartmentBreakdown(year);
  const cats = await getCategoryBreakdown(year);
  const monthly = await getMonthlyTrend(year);
  const recent = await getRecentRecords(8);
  const verification = await getVerificationBreakdown();
  const topExp = await getTopExpenditures(6, year);
  const events = (await getCalendar({ year })).slice(0, 5);

  const budgetChange = prev ? summary.totalBudget - prev.totalBudget : 0;
  const growth = prev && prev.totalBudget > 0 ? (budgetChange / prev.totalBudget) * 100 : 0;
  const verified = verification.find((v) => v.status === 'verified')?.count || 0;
  const pending = verification.find((v) => v.status === 'pending')?.count || 0;
  const unverified = verification.find((v) => v.status === 'unverified')?.count || 0;
  const totalRecords = verified + pending + unverified;

  const deptChart = depts
    .filter((d) => d.allocated > 0)
    .slice(0, 10)
    .map((d) => ({ name: d.code, allocated: d.allocated, spent: d.spent }));

  const utilChart = depts
    .filter((d) => d.allocated > 0)
    .slice(0, 12)
    .map((d) => ({ name: d.code, utilization: Number(d.utilization.toFixed(1)) }));

  const catChart = cats
    .filter((c) => c.spent > 0)
    .map((c) => ({ name: c.code, spent: c.spent, color: c.color }));

  const exportRows = summaries.map((s) => ({
    'Fiscal Year': s.year,
    'Total Budget (PHP)': s.totalBudget,
    'Total Expenditure (PHP)': s.totalExpenditure,
    'Remaining (PHP)': s.remaining,
    'Utilization (%)': s.utilization.toFixed(2),
    'Budget Records': s.budgetRecords,
    'Expenditure Records': s.expenditureRecords,
    Departments: s.departments,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Public Dashboard"
        title="Financial Dashboard"
        subtitle={`A consolidated view of Lipa City's historical budget and spending for fiscal year ${year}. Every figure updates with the year selector.`}
      >
        <YearPills years={years} current={year} />
      </PageHeader>

      {totalRecords === 0 && (
        <InfoNote>
          No budget or expenditure records have been published yet. Figures below show ₱0.00 until an administrator adds
          records in the admin panel. New records appear here automatically.
        </InfoNote>
      )}

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Budget"
          value={formatPeso(summary.totalBudget, true)}
          sub={`${summary.budgetRecords} appropriations across ${summary.departments} departments`}
          icon={<Wallet className="h-5 w-5" />}
          tone="blue"
          delta={
            prev
              ? {
                  value: `${budgetChange >= 0 ? '+' : ''}${formatPeso(budgetChange, true)} (${formatPct(growth)}) vs FY ${year - 1}`,
                  positive: budgetChange >= 0,
                }
              : undefined
          }
        />
        <StatCard
          label="Total Expenditures"
          value={formatPeso(summary.totalExpenditure, true)}
          sub={`${summary.expenditureRecords} recorded disbursements`}
          icon={<Receipt className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={summary.remaining >= 0 ? 'Remaining Budget' : 'Overspending'}
          value={formatPeso(Math.abs(summary.remaining), true)}
          sub={summary.remaining >= 0 ? 'Allocation not yet spent' : 'Expenditure exceeds allocation'}
          icon={<PiggyBank className="h-5 w-5" />}
          tone={summary.remaining >= 0 ? 'green' : 'red'}
        />
        <StatCard
          label="Budget Utilization"
          value={formatPct(summary.utilization)}
          sub={summary.utilization > 100 ? 'Above 100% — overspending recorded' : 'Share of allocation already spent'}
          icon={<Gauge className="h-5 w-5" />}
          tone={summary.utilization > 100 ? 'red' : summary.utilization > 90 ? 'amber' : 'green'}
          progress={summary.utilization}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          title="Department Spending"
          subtitle={`Allocated vs. spent by department · FY ${year}`}
          className="xl:col-span-2"
          action={
            <Link href={`/departments?year=${year}`} className="btn btn-ghost !px-2.5 !py-1.5 text-[11px]">
              View departments <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        >
          {deptChart.length ? <DeptBarChart data={deptChart} height={360} /> : <EmptyState title="No department data" />}
        </SectionCard>

        <SectionCard title="Top Spending Categories" subtitle={`Share of FY ${year} expenditures`}>
          {catChart.length === 0 && <EmptyState title="No data available" body="Category spending appears once expenditures are recorded." />}
          {catChart.length > 0 && <CategoryPieChart data={catChart} />}
          <div className="mt-2 space-y-1.5">
            {cats.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center justify-between text-[11.5px]">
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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title="Annual Expenditure Trend" subtitle={`Monthly recorded spending · FY ${year}`} className="xl:col-span-2">
          {monthly.some((m) => m.amount > 0) ? (
            <TrendAreaChart data={monthly} height={300} />
          ) : (
            <EmptyState title="No data available" body="Monthly spending appears once expenditures are recorded." />
          )}
        </SectionCard>

        <SectionCard
          title="Budget Difference Calculator"
          subtitle="Test any allocation against actual spending"
        >
          <BudgetCalculator defaultAllocated={summary.totalBudget} defaultSpent={summary.totalExpenditure} />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title="Department Utilization Rate" subtitle={`Percentage of allocation spent · FY ${year}`} className="xl:col-span-2">
          {utilChart.length > 0 ? (
            <UtilizationChart data={utilChart} height={320} />
          ) : (
            <EmptyState title="No data available" body="Utilization appears once budget allocations are recorded." />
          )}
        </SectionCard>

        <SectionCard title="Largest Expenditures" subtitle={`Highest single records · FY ${year}`}>
          <div className="space-y-2">
            {topExp.length === 0 && <EmptyState title="No expenditures recorded" />}
            {topExp.map((e, i) => (
              <div key={e.id} className="flex items-start gap-3 rounded-2xl bg-[color:var(--track)] px-3 py-2.5">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-electric/15 text-[10px] font-extrabold text-royal dark:text-sky">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-semibold">{e.description}</p>
                  <p className="truncate text-[10px] text-faint">
                    {e.department} · {e.category || 'Uncategorized'}
                  </p>
                </div>
                <span className="shrink-0 text-[10.5px] font-bold">{formatPeso(e.amount, true)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Yearly Financial Summary"
        subtitle="Budget, expenditure, remaining balance, utilization and year-over-year change"
        action={<ExportButtons rows={exportRows} filename={`lipa-yearly-summary`} />}
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fiscal Year</th>
                <th className="text-right">Budget</th>
                <th className="text-right">Expenditure</th>
                <th className="text-right">Remaining</th>
                <th className="text-right">Utilization</th>
                <th className="text-right">Budget Change</th>
                <th className="text-right">Growth</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {summaries.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[12px] text-faint">
                    No data available — no fiscal year records have been entered yet.
                  </td>
                </tr>
              )}
              {summaries.map((s, i) => {
                const p = summaries[i - 1];
                const change = p ? s.totalBudget - p.totalBudget : 0;
                const g = p && p.totalBudget > 0 ? (change / p.totalBudget) * 100 : 0;
                return (
                  <tr key={s.year}>
                    <td className="font-bold">FY {s.year}</td>
                    <td className="text-right">{formatPeso(s.totalBudget)}</td>
                    <td className="text-right">{formatPeso(s.totalExpenditure)}</td>
                    <td className={`text-right font-semibold ${s.remaining < 0 ? 'text-rose-500' : ''}`}>
                      {formatPeso(s.remaining)}
                    </td>
                    <td className="text-right">
                      <span className={`chip ${s.utilization > 100 ? 'chip-red' : s.utilization > 90 ? 'chip-amber' : 'chip-green'}`}>
                        {formatPct(s.utilization)}
                      </span>
                    </td>
                    <td className="text-right">{p ? `${change >= 0 ? '+' : ''}${formatPeso(change)}` : '—'}</td>
                    <td className="text-right">
                      {p ? (
                        <span className={`inline-flex items-center gap-1 font-semibold ${change >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-500'}`}>
                          {change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {formatPct(g)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="text-right">
                      <Link href={`/dashboard?year=${s.year}`} className="btn btn-ghost !px-2 !py-1 text-[10.5px]">
                        View <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          title="Recently Updated Records"
          subtitle="Latest additions and modifications"
          className="xl:col-span-2"
          action={
            <Link href="/timeline" className="btn btn-ghost !px-2.5 !py-1.5 text-[11px]">
              Timeline <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {recent.map((r) => (
              <div key={`${r.kind}-${r.id}`} className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--track)] px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-[12px] font-semibold">{r.title}</p>
                  <span className="shrink-0 text-[10px] font-bold text-faint">{formatPeso(r.amount, true)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="truncate text-[10.5px] text-faint">
                    {r.department} · FY {r.year}
                  </p>
                  <span className={`chip !px-2 !py-0.5 !text-[9px] ${statusClass(r.verification_status)}`}>
                    {r.verification_status}
                  </span>
                </div>
                <p className="mt-0.5 text-[9.5px] text-faint">{formatDateTime(r.updated_at)}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Record Verification" subtitle="Transparency status across all records">
          <div className="space-y-2.5">
            {[
              { label: 'Verified', count: verified, icon: CircleCheck, tone: 'text-emerald-500' },
              { label: 'Pending Verification', count: pending, icon: CircleAlert, tone: 'text-amber-500' },
              { label: 'Unverified', count: unverified, icon: CircleHelp, tone: 'text-rose-400' },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="rounded-2xl bg-[color:var(--track)] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[11.5px] font-semibold">
                      <Icon className={`h-4 w-4 ${s.tone}`} /> {s.label}
                    </span>
                    <span className="text-[16px] font-extrabold">{s.count}</span>
                  </div>
                  <div className="progress mt-2">
                    <span style={{ width: `${totalRecords ? (s.count / totalRecords) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 space-y-2">
            {events.map((e) => (
              <div key={e.id} className="flex items-center gap-2.5 text-[11px]">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-electric" />
                <span className="truncate text-soft">{e.title}</span>
                <span className="ml-auto shrink-0 text-[10px] font-semibold text-faint">{e.event_date}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { href: '/budget-records', label: 'Budget Records', desc: 'Browse every appropriation', icon: Wallet },
          { href: '/expenditures', label: 'Expenditures', desc: 'Inspect every disbursement', icon: Receipt },
          { href: '/analytics', label: 'Analytics', desc: 'Compare years and categories', icon: Tags },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.href} href={m.href} className="card card-hover flex items-center gap-3 p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric/20 to-royal/10 text-royal dark:text-sky">
                <Icon className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold">{m.label}</p>
                <p className="truncate text-[10.5px] text-faint">{m.desc}</p>
              </div>
              <ArrowUpRight className="ml-auto h-4 w-4 text-faint" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
