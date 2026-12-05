import Link from 'next/link';
import {
  Wallet,
  Receipt,
  PiggyBank,
  Gauge,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Building2,
  ChartNoAxesCombined,
  FileBarChart,
  FileText,
  History,
  FolderKanban,
  ShieldCheck,
  Sparkles,
  Landmark,
  CircleCheck,
  CircleAlert,
  CircleHelp,
  CalendarDays,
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
  getCalendar,
} from '@/lib/queries';
import { formatPeso, formatPct, formatDateTime, statusClass } from '@/lib/format';
import { StatCard, SectionCard, Badge, EmptyState } from '@/components/ui';
import { DeptBarChart, TrendAreaChart, CategoryPieChart } from '@/components/charts';
import { YearPills } from '@/components/year-pills';

export const dynamic = 'force-dynamic';

const modules = [
  { href: '/dashboard', label: 'Dashboard', desc: 'Live financial overview and utilization', icon: Gauge },
  { href: '/budget-records', label: 'Budget Records', desc: 'Historical appropriations by department', icon: Wallet },
  { href: '/expenditures', label: 'Expenditures', desc: 'Every recorded disbursement', icon: Receipt },
  { href: '/departments', label: 'Departments', desc: 'Allocation and spending per office', icon: Building2 },
  { href: '/projects', label: 'Projects', desc: 'Government projects and their budgets', icon: FolderKanban },
  { href: '/analytics', label: 'Analytics', desc: 'Comparisons, trends and insights', icon: ChartNoAxesCombined },
  { href: '/timeline', label: 'Timeline', desc: 'Spending history, year by year', icon: History },
  { href: '/documents', label: 'Documents', desc: 'Source files and supporting records', icon: FileText },
  { href: '/reports', label: 'Reports', desc: 'Generate, print and export reports', icon: FileBarChart },
];

export default async function HomePage({ searchParams }: { searchParams: { year?: string } }) {
  const years = await getYears();
  const year = Number(searchParams.year) || years[0];
  const summary = await getYearSummary(year);
  const summaries = await getYearSummaries();
  const prev = summaries.find((s) => s.year === year - 1);
  const depts = await getDepartmentBreakdown(year);
  const cats = await getCategoryBreakdown(year);
  const monthly = await getMonthlyTrend(year);
  const recent = await getRecentRecords(6);
  const verification = await getVerificationBreakdown();
  const events = (await getCalendar({ year })).slice(0, 4);

  const budgetChange = prev ? summary.totalBudget - prev.totalBudget : 0;
  const growth = prev && prev.totalBudget > 0 ? (budgetChange / prev.totalBudget) * 100 : 0;
  const verified = verification.find((v) => v.status === 'verified')?.count || 0;
  const pending = verification.find((v) => v.status === 'pending')?.count || 0;
  const unverified = verification.find((v) => v.status === 'unverified')?.count || 0;
  const totalRecords = verified + pending + unverified;

  const deptChart = depts
    .filter((d) => d.allocated > 0)
    .slice(0, 8)
    .map((d) => ({ name: d.code, allocated: d.allocated, spent: d.spent }));

  return (
    <div className="space-y-5">
      {/* HERO */}
      <section className="glass-strong relative overflow-hidden rounded-[2rem] px-6 py-8 sm:px-10 sm:py-12">
        <div className="hero-orb -left-16 -top-20 h-72 w-72 bg-electric/50" />
        <div className="hero-orb -right-10 top-10 h-64 w-64 bg-sky/40" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fadeUp">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="chip chip-blue">
                <Landmark className="h-3 w-3" /> Lipa City, Batangas
              </span>
              <span className="chip">FY {year} snapshot</span>
            </div>
            <h1 className="text-[34px] font-black leading-[1.02] tracking-tight sm:text-[46px]">
              LIPA BUDGET
              <br />
              <span className="gradient-text">TRACKER</span>
            </h1>
            <p className="mt-3 text-[15px] font-extrabold uppercase tracking-[0.24em] text-royal dark:text-sky">
              Where does the money go?
            </p>
            <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-soft">
              A public transparency platform for monitoring, organizing and analyzing the historical budget allocations and
              expenditures of Lipa City. Explore how funds are distributed across departments and projects, track utilization,
              compare fiscal years, and follow every peso from appropriation to expenditure.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link href={`/dashboard?year=${year}`} className="btn btn-primary">
                Explore the Dashboard <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href="/budget-records" className="btn btn-glass">
                Browse Budget Records
              </Link>
              <Link href="/reports" className="btn btn-ghost">
                Generate a Report
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-faint">
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck className="h-3.5 w-3.5 text-emerald-500" /> {verified} verified records
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleAlert className="h-3.5 w-3.5 text-amber-500" /> {pending} pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleHelp className="h-3.5 w-3.5 text-rose-400" /> {unverified} unverified
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="glass animate-floaty rounded-[1.75rem] p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-faint">Total Budget · FY {year}</p>
                  <p className="mt-1.5 text-[30px] font-black tracking-tight">{formatPeso(summary.totalBudget, true)}</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-electric to-royal text-white">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-5 space-y-3">
                <div>
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="text-soft">Expenditures</span>
                    <span>{formatPeso(summary.totalExpenditure, true)}</span>
                  </div>
                  <div className="progress mt-1.5">
                    <span style={{ width: `${Math.min(100, summary.utilization)}%` }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[color:var(--track)] p-3">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-faint">Remaining</p>
                    <p className="mt-1 text-[15px] font-extrabold">{formatPeso(summary.remaining, true)}</p>
                  </div>
                  <div className="rounded-2xl bg-[color:var(--track)] p-3">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-faint">Utilization</p>
                    <p className="mt-1 text-[15px] font-extrabold">{formatPct(summary.utilization)}</p>
                  </div>
                </div>
                {prev && (
                  <p className={`flex items-center gap-1.5 text-[11px] font-semibold ${budgetChange >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
                    {budgetChange >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {budgetChange >= 0 ? '+' : ''}
                    {formatPct(growth)} vs FY {year - 1}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* YEAR + KPI */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[17px] font-extrabold tracking-tight">Financial Summary</h2>
          <p className="text-[11.5px] text-faint">All dashboard figures update with the selected fiscal year.</p>
        </div>
        <YearPills years={years} current={year} />
      </div>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Budget"
          value={formatPeso(summary.totalBudget, true)}
          sub={`${summary.budgetRecords} budget records across ${summary.departments} departments`}
          icon={<Wallet className="h-5 w-5" />}
          tone="blue"
          delta={prev ? { value: `${budgetChange >= 0 ? '+' : ''}${formatPeso(budgetChange, true)} vs FY ${year - 1}`, positive: budgetChange >= 0 } : undefined}
        />
        <StatCard
          label="Total Expenditures"
          value={formatPeso(summary.totalExpenditure, true)}
          sub={`${summary.expenditureRecords} expenditure records recorded`}
          icon={<Receipt className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={summary.remaining >= 0 ? 'Remaining Budget' : 'Overspending'}
          value={formatPeso(Math.abs(summary.remaining), true)}
          sub={summary.remaining >= 0 ? 'Unspent allocation for the fiscal year' : 'Expenditures exceed the allocation'}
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

      {/* CHARTS */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          title="Department Spending"
          subtitle={`Allocated vs. spent by department · FY ${year}`}
          className="xl:col-span-2"
          action={<Link href={`/departments?year=${year}`} className="btn btn-ghost !px-2.5 !py-1.5 text-[11px]">View all <ArrowUpRight className="h-3 w-3" /></Link>}
        >
          {deptChart.length ? <DeptBarChart data={deptChart} /> : <EmptyState title="No data available" body="Department spending appears once records are entered." />}
        </SectionCard>
        <SectionCard title="Top Spending Categories" subtitle={`Share of FY ${year} expenditures`}>
          {cats.some((c) => c.spent > 0) ? (
            <CategoryPieChart data={cats.filter((c) => c.spent > 0).map((c) => ({ name: c.code, spent: c.spent, color: c.color }))} />
          ) : (
            <EmptyState title="No data available" body="Category shares appear once expenditures are recorded." />
          )}
          <div className="mt-2 space-y-1.5">
            {cats.slice(0, 4).map((c) => (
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
          {monthly.some((m) => m.amount > 0) ? <TrendAreaChart data={monthly} /> : <EmptyState title="No data available" body="Monthly spending appears once expenditures are recorded." />}
        </SectionCard>

        <SectionCard title="Recently Updated Records" subtitle="Latest additions and modifications" action={<Link href="/timeline" className="btn btn-ghost !px-2.5 !py-1.5 text-[11px]">Timeline</Link>}>
          <div className="space-y-2.5">
            {recent.length === 0 && <EmptyState title="No data available" body="Recently updated records will appear here." />}
            {recent.map((r) => (
              <div key={`${r.kind}-${r.id}`} className="rounded-2xl bg-[color:var(--track)] px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-[12px] font-semibold">{r.title}</p>
                  <span className="shrink-0 text-[10px] font-bold text-faint">{formatPeso(r.amount, true)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="truncate text-[10.5px] text-faint">{r.department}</p>
                  <span className={`chip !px-2 !py-0.5 !text-[9px] ${statusClass(r.verification_status)}`}>{r.verification_status}</span>
                </div>
                <p className="mt-0.5 text-[9.5px] text-faint">{formatDateTime(r.updated_at)}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* QUICK ACCESS */}
      <SectionCard title="Explore the Platform" subtitle="Every module is connected to the same live dataset">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.href} href={m.href} className="group flex items-center gap-3 rounded-2xl border border-[color:var(--line)] bg-[color:var(--track)] px-3.5 py-3 transition-all hover:-translate-y-0.5 hover:border-electric/40 hover:bg-electric/10">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-electric/20 to-royal/10 text-royal dark:text-sky">
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-bold">{m.label}</p>
                  <p className="truncate text-[10.5px] text-faint">{m.desc}</p>
                </div>
                <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      </SectionCard>

      {/* TRANSPARENCY + CALENDAR */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="Record Verification" subtitle="Transparency status across all records" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: 'Verified', count: verified, icon: CircleCheck, tone: 'text-emerald-500', chip: 'chip-green' },
              { label: 'Pending Verification', count: pending, icon: CircleAlert, tone: 'text-amber-500', chip: 'chip-amber' },
              { label: 'Unverified', count: unverified, icon: CircleHelp, tone: 'text-rose-400', chip: 'chip-red' },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="rounded-2xl bg-[color:var(--track)] p-4">
                  <Icon className={`h-5 w-5 ${s.tone}`} />
                  <p className="mt-2 text-[22px] font-extrabold">{s.count}</p>
                  <p className="text-[10.5px] font-semibold text-faint">{s.label}</p>
                  <div className="progress mt-2">
                    <span style={{ width: `${totalRecords ? (s.count / totalRecords) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-faint">
            Verification labels describe the review status of each record. See <Link href="/about" className="font-semibold text-royal dark:text-sky underline-offset-2 hover:underline">About</Link> and{' '}
            <Link href="/documents" className="font-semibold text-royal dark:text-sky underline-offset-2 hover:underline">Financial Documents</Link> for source information.
          </p>
        </SectionCard>

        <SectionCard title="Budget Calendar" subtitle={`Key dates · FY ${year}`} action={<Link href="/timeline" className="btn btn-ghost !px-2 !py-1 text-[11px]"><CalendarDays className="h-3.5 w-3.5" /></Link>}>
          <div className="space-y-2">
            {events.length === 0 && <p className="text-[11.5px] text-faint">No calendar events recorded for this year.</p>}
            {events.map((e) => (
              <div key={e.id} className="flex gap-3 rounded-2xl bg-[color:var(--track)] px-3 py-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/70 text-[10px] font-extrabold leading-none text-royal dark:bg-white/10 dark:text-sky">
                  <span>{e.event_date.slice(8, 10)}</span>
                  <span className="text-[8px] font-bold opacity-70">{new Date(e.event_date).toLocaleString('en', { month: 'short' })}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-semibold">{e.title}</p>
                  <p className="truncate text-[10px] text-faint">{e.event_type}</p>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* FOOTPRINT */}
      <section className="glass relative overflow-hidden rounded-[1.75rem] p-6 sm:p-8">
        <div className="hero-orb -right-16 -bottom-20 h-56 w-56 bg-electric/40" />
        <div className="relative flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-electric" />
              <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-royal dark:text-sky">Public Transparency</span>
            </div>
            <h2 className="text-[20px] font-extrabold tracking-tight">Understand every peso, year by year.</h2>
            <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-soft">
              LIPA BUDGET TRACKER organizes {totalRecords} financial records across {summaries.length} fiscal years. Compare
              allocations, examine utilization, download source documents and generate printable reports — all in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/analytics" className="btn btn-primary">
              <ChartNoAxesCombined className="h-4 w-4" /> Compare Years
            </Link>
            <Link href="/documents" className="btn btn-glass">
              <FileText className="h-4 w-4" /> Source Documents
            </Link>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] leading-relaxed text-faint">
        LIPA BUDGET TRACKER is an independent transparency project for Lipa City, Batangas. Figures reflect records entered
        by authorized administrators and should be confirmed with the issuing office. <ShieldCheck className="inline h-3 w-3" />
      </p>
    </div>
  );
}
