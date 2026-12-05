import Link from 'next/link';
import {
  Wallet,
  Receipt,
  Database,
  FolderKanban,
  FileText,
  MessageSquare,
  ShieldAlert,
  Activity,
  ArrowUpRight,
  Building2,
  Layers,
  Settings,
  HardDriveDownload,
} from 'lucide-react';
import {
  getAdminStats,
  getYearSummaries,
  getVerificationBreakdown,
  getActivityLogs,
  getFeedback,
  getTopExpenditures,
} from '@/lib/queries';
import { formatPeso, formatDate } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, Badge, EmptyState } from '@/components/ui';
import { YearlyComparisonChart } from '@/components/charts';

export const dynamic = 'force-dynamic';

const MANAGE = [
  { href: '/admin/budget-records', label: 'Budget Records', icon: <Database className="h-4 w-4" /> },
  { href: '/admin/expenditures', label: 'Expenditures', icon: <Receipt className="h-4 w-4" /> },
  { href: '/admin/departments', label: 'Departments', icon: <Building2 className="h-4 w-4" /> },
  { href: '/admin/projects', label: 'Projects', icon: <FolderKanban className="h-4 w-4" /> },
  { href: '/admin/categories', label: 'Categories', icon: <Layers className="h-4 w-4" /> },
  { href: '/admin/documents', label: 'Documents', icon: <FileText className="h-4 w-4" /> },
  { href: '/admin/reports', label: 'Reports', icon: <FileText className="h-4 w-4" /> },
  { href: '/admin/feedback', label: 'Feedback', icon: <MessageSquare className="h-4 w-4" /> },
  { href: '/admin/activity-logs', label: 'Activity Logs', icon: <Activity className="h-4 w-4" /> },
  { href: '/admin/backup', label: 'Backup & Restore', icon: <HardDriveDownload className="h-4 w-4" /> },
  { href: '/admin/settings', label: 'Account Settings', icon: <Settings className="h-4 w-4" /> },
];

export default async function AdminDashboardPage() {
  const stats = await getAdminStats();
  const summaries = await getYearSummaries();
  const verification = await getVerificationBreakdown();
  const logs = await getActivityLogs(8);
  const feedback = (await getFeedback()).slice(0, 5);
  const top = await getTopExpenditures(5);

  const chartData = summaries.map((s) => ({
    year: String(s.year),
    budget: s.totalBudget,
    expenditure: s.totalExpenditure,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Admin Dashboard"
        subtitle="A live overview of the dataset, verification status and recent administrative activity."
      >
        <Link href="/admin/backup" className="btn btn-glass !px-3.5 !py-2 text-[12px]">
          <HardDriveDownload className="h-4 w-4" /> Backup
        </Link>
        <Link href="/dashboard" className="btn btn-primary !px-3.5 !py-2 text-[12px]">
          <ArrowUpRight className="h-4 w-4" /> Public Dashboard
        </Link>
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Budget" value={formatPeso(stats.totalBudget, true)} sub="All allocated records" icon={<Wallet className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total Expenditure" value={formatPeso(stats.totalExpenditure, true)} sub="All expenditure records" icon={<Receipt className="h-5 w-5" />} tone="green" />
        <StatCard label="Budget Records" value={String(stats.budgetRecords)} sub={`${stats.expenditureRecords} expenditure records`} icon={<Database className="h-5 w-5" />} tone="violet" />
        <StatCard label="Pending Verification" value={String(stats.pendingRecords)} sub="Records awaiting confirmation" icon={<ShieldAlert className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="stagger grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <MiniStat label="Departments" value={stats.departments} />
        <MiniStat label="Projects" value={stats.projects} />
        <MiniStat label="Categories" value={stats.categories} />
        <MiniStat label="Documents" value={stats.documents} />
        <MiniStat label="Feedback" value={stats.feedback} hint={`${stats.newFeedback} new`} />
        <MiniStat label="Activity Logs" value={stats.logs} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <SectionCard title="Budget vs Expenditure by Year" subtitle="All fiscal years in the dataset." className="lg:col-span-2">
          <YearlyComparisonChart data={chartData} />
        </SectionCard>

        <SectionCard title="Verification Status" subtitle="Across budget and expenditure records.">
          <div className="space-y-2.5">
            {verification.map((v) => {
              const total = verification.reduce((s, x) => s + x.count, 0) || 1;
              const pct = (v.count / total) * 100;
              return (
                <div key={v.status}>
                  <div className="mb-1 flex items-center justify-between text-[11.5px]">
                    <Badge status={v.status} />
                    <span className="font-semibold tabular-nums">{v.count}</span>
                  </div>
                  <div className="progress">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {verification.length === 0 && <EmptyState title="No records" />}
          </div>
          <div className="mt-4 rounded-2xl border border-[color:var(--line)] p-3 text-[11px] text-soft">
            Verified records have been cross-checked. Pending records still need confirmation. Missing data is never treated as zero.
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SectionCard
          title="Recent Activity"
          subtitle="Latest administrative actions."
          action={<Link href="/admin/activity-logs" className="text-[11px] font-semibold text-royal dark:text-sky">View all</Link>}
        >
          <div className="space-y-2">
            {logs.map((l) => (
              <div key={l.id} className="flex items-start gap-3 rounded-2xl border border-[color:var(--line)] px-3 py-2.5">
                <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-electric/15 text-royal dark:text-sky">
                  <Activity className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold">{l.action} · {l.entity}</p>
                  <p className="truncate text-[10.5px] text-faint">{l.details || '—'}</p>
                </div>
                <span className="shrink-0 text-[10px] text-faint">{formatDate(l.created_at)}</span>
              </div>
            ))}
            {logs.length === 0 && <EmptyState title="No activity yet" />}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Feedback"
          subtitle="Messages from the public."
          action={<Link href="/admin/feedback" className="text-[11px] font-semibold text-royal dark:text-sky">Manage</Link>}
        >
          <div className="space-y-2">
            {feedback.map((f) => (
              <div key={f.id} className="rounded-2xl border border-[color:var(--line)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[12px] font-semibold">{f.subject}</p>
                  <Badge status={f.status} />
                </div>
                <p className="mt-0.5 line-clamp-2 text-[10.5px] text-soft">{f.message}</p>
                <p className="mt-1 text-[10px] text-faint">{f.name || 'Anonymous'} · {formatDate(f.created_at)}</p>
              </div>
            ))}
            {feedback.length === 0 && <EmptyState title="No feedback yet" />}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Largest Expenditure Records" subtitle="Top five by amount.">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Department</th>
                <th>Category</th>
                <th className="text-right">Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {top.map((t) => (
                <tr key={t.id}>
                  <td className="font-semibold">{t.description}</td>
                  <td className="text-soft">{t.department}</td>
                  <td className="text-soft">{t.category}</td>
                  <td className="text-right tabular-nums">{formatPeso(t.amount)}</td>
                  <td className="text-soft">{formatDate(t.expense_date)}</td>
                  <td><Badge status={t.verification_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Manage Data" subtitle="Jump to any administrative module.">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {MANAGE.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="flex items-center gap-2.5 rounded-2xl border border-[color:var(--line)] px-3.5 py-3 text-[12px] font-semibold transition hover:border-electric/40 hover:bg-electric/5"
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-electric/15 text-royal dark:text-sky">{m.icon}</span>
              {m.label}
            </Link>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="card p-3.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-faint">{label}</p>
      <p className="mt-1 text-xl font-extrabold tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-amber-600 dark:text-amber-300">{hint}</p>}
    </div>
  );
}
