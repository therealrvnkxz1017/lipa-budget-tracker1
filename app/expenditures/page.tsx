import { Receipt, Wallet, Gauge, Layers, TrendingUp } from 'lucide-react';
import { getYears, getDepartments, getCategories, getExpenditureRecords, getYearSummary, getTopExpenditures } from '@/lib/queries';
import { formatPeso, formatPct, formatDate, statusClass, statusLabel } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, EmptyState } from '@/components/ui';
import { SelectNav, FilterSearch, ClearFilters, ExportButtons } from '@/components/query-controls';

export const dynamic = 'force-dynamic';

export default async function ExpendituresPage({
  searchParams,
}: {
  searchParams: { year?: string; dept?: string; category?: string; status?: string; q?: string; sort?: string };
}) {
  const years = await getYears();
  const departments = await getDepartments();
  const categories = await getCategories();

  const year = Number(searchParams.year) || 0;
  const dept = Number(searchParams.dept) || 0;
  const category = Number(searchParams.category) || 0;
  const status = searchParams.status || '';
  const q = searchParams.q || '';
  const sort = searchParams.sort || 'amount_desc';

  const rows = await getExpenditureRecords({
    year: year || undefined,
    departmentId: dept || undefined,
    categoryId: category || undefined,
    status: status || undefined,
    q: q || undefined,
    sort,
    limit: 600,
  });

  const total = rows.reduce((s, r) => s + r.amount, 0);
  const summaryYear = year || years[0];
  const summary = await getYearSummary(summaryYear);
  const top = await getTopExpenditures(5, year || undefined);
  const activeFilters = [year, dept, category, status, q].filter(Boolean).length;

  const exportRows = rows.map((r) => ({
    ID: r.id,
    'Fiscal Year': r.year,
    Department: r.department,
    'Dept Code': r.department_code,
    Category: r.category || 'Uncategorized',
    Project: r.project || '',
    'Amount (PHP)': r.amount,
    Description: r.description,
    'Expense Date': r.expense_date,
    Source: r.source,
    'Verification Status': r.verification_status,
    'Last Updated': r.updated_at,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Disbursements"
        title="Expenditure Records"
        subtitle="Every recorded disbursement, tied to a department, category and — where available — a specific project."
      >
        <ExportButtons rows={exportRows} filename="lipa-expenditures" />
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Records Shown"
          value={String(rows.length)}
          sub={activeFilters ? `${activeFilters} active filter${activeFilters > 1 ? 's' : ''}` : 'All expenditure records'}
          icon={<Layers className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Total in View"
          value={formatPeso(total, true)}
          sub="Sum of the filtered disbursements"
          icon={<Receipt className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={year ? `FY ${year} Budget` : `FY ${summaryYear} Budget`}
          value={formatPeso(summary.totalBudget, true)}
          sub="Allocation for the selected fiscal year"
          icon={<Wallet className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label={year ? `FY ${year} Utilization` : `FY ${summaryYear} Utilization`}
          value={formatPct(summary.utilization)}
          sub="Expenditure as a share of allocation"
          icon={<Gauge className="h-5 w-5" />}
          tone={summary.utilization > 100 ? 'red' : 'green'}
          progress={summary.utilization}
        />
      </div>

      <SectionCard title="Search & Filter" subtitle="Narrow disbursements by year, department, category or status">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end">
            <FilterSearch placeholder="Search description, department, category or project…" value={q} />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <SelectNav
                param="year"
                value={String(year || '')}
                label="Fiscal Year"
                allLabel="All years"
                options={years.map((y) => ({ value: String(y), label: `FY ${y}` }))}
              />
              <SelectNav
                param="dept"
                value={String(dept || '')}
                label="Department"
                allLabel="All departments"
                options={departments.map((d) => ({ value: String(d.id), label: d.code }))}
              />
              <SelectNav
                param="category"
                value={String(category || '')}
                label="Category"
                allLabel="All categories"
                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
              />
              <SelectNav
                param="status"
                value={status}
                label="Verification"
                allLabel="Any status"
                options={[
                  { value: 'verified', label: 'Verified' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'unverified', label: 'Unverified' },
                ]}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SelectNav
                param="sort"
                value={sort}
                label="Sort by"
                options={[
                  { value: 'amount_desc', label: 'Amount (high → low)' },
                  { value: 'amount_asc', label: 'Amount (low → high)' },
                  { value: 'date_desc', label: 'Date (newest first)' },
                  { value: 'date_asc', label: 'Date (oldest first)' },
                  { value: 'dept', label: 'Department (A → Z)' },
                ]}
              />
              {activeFilters > 0 && <ClearFilters keys={['year', 'dept', 'category', 'status', 'q', 'sort']} />}
            </div>
            <p className="text-[11px] text-faint">
              Showing <span className="font-bold text-soft">{rows.length}</span> record{rows.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <SectionCard
          title="Disbursement Records"
          subtitle="Each row is a single recorded expenditure"
          className="xl:col-span-3"
          action={<ExportButtons rows={exportRows} filename="lipa-expenditures-filtered" showPdf={false} />}
        >
          {rows.length === 0 ? (
            <EmptyState title="No expenditures match your filters" body="Try clearing one or more filters, or search a different term." />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Department</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Project</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-[10.5px] text-faint">{formatDate(r.expense_date)}</td>
                      <td className="whitespace-nowrap">
                        <span className="font-semibold">{r.department_code}</span>
                        <span className="ml-1.5 hidden text-[10.5px] text-faint 2xl:inline">{r.department}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        {r.category ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px]">
                            <span className="h-2 w-2 rounded-full" style={{ background: r.category_color || '#278BFF' }} />
                            {r.category}
                          </span>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                      <td className="max-w-[300px] truncate" title={r.description}>
                        {r.description}
                      </td>
                      <td className="max-w-[150px] truncate text-[10.5px] text-faint" title={r.project || ''}>
                        {r.project || '—'}
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold">{formatPeso(r.amount)}</td>
                      <td>
                        <span className={`chip ${statusClass(r.verification_status)}`}>{statusLabel(r.verification_status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Largest Expenditures" subtitle={year ? `FY ${year}` : 'All fiscal years'}>
          <div className="space-y-2.5">
            {top.map((e, i) => (
              <div key={e.id} className="rounded-2xl bg-[color:var(--track)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-electric/15 text-[10px] font-extrabold text-royal dark:text-sky">
                    {i + 1}
                  </span>
                  <p className="min-w-0 flex-1 truncate text-[11.5px] font-semibold">{e.description}</p>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="truncate text-[10px] text-faint">{e.department}</span>
                  <span className="text-[11px] font-bold">{formatPeso(e.amount, true)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-faint">
            <TrendingUp className="h-3.5 w-3.5" /> Ranked by single-record amount
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
