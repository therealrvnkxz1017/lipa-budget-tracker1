import Link from 'next/link';
import { Wallet, Receipt, PiggyBank, Gauge, ArrowUpRight, Layers } from 'lucide-react';
import { getYears, getDepartments, getCategories, getBudgetRecords, getYearSummary } from '@/lib/queries';
import { formatPeso, formatPct, formatDate, statusClass, statusLabel } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, EmptyState } from '@/components/ui';
import { SelectNav, FilterSearch, ClearFilters, ExportButtons } from '@/components/query-controls';

export const dynamic = 'force-dynamic';

export default async function BudgetRecordsPage({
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

  const rows = await getBudgetRecords({
    year: year || undefined,
    departmentId: dept || undefined,
    categoryId: category || undefined,
    status: status || undefined,
    q: q || undefined,
    sort,
    limit: 600,
  });

  const totalAllocated = rows.reduce((s, r) => s + r.allocated_amount, 0);
  const summaryYear = year || years[0];
  const summary = await getYearSummary(summaryYear);
  const activeFilters = [year, dept, category, status, q].filter(Boolean).length;

  const exportRows = rows.map((r) => ({
    ID: r.id,
    'Fiscal Year': r.year,
    Department: r.department,
    'Dept Code': r.department_code,
    Category: r.category || 'Uncategorized',
    'Allocated Amount (PHP)': r.allocated_amount,
    Description: r.description,
    Source: r.source,
    'Verification Status': r.verification_status,
    'Last Updated': r.updated_at,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Historical Records"
        title="Budget Records"
        subtitle="Every recorded appropriation for Lipa City, searchable by fiscal year, department, category and verification status."
      >
        <ExportButtons rows={exportRows} filename="lipa-budget-records" />
      </PageHeader>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Records Shown"
          value={String(rows.length)}
          sub={activeFilters ? `${activeFilters} active filter${activeFilters > 1 ? 's' : ''}` : 'All records in the dataset'}
          icon={<Layers className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Allocated in View"
          value={formatPeso(totalAllocated, true)}
          sub="Sum of the filtered appropriations"
          icon={<Wallet className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={year ? `FY ${year} Expenditure` : `FY ${summaryYear} Expenditure`}
          value={formatPeso(summary.totalExpenditure, true)}
          sub={year ? 'Expenditure recorded for the selected year' : 'Latest fiscal year expenditure'}
          icon={<Receipt className="h-5 w-5" />}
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

      <SectionCard title="Search & Filter" subtitle="Filters combine to narrow the record set">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end">
            <FilterSearch placeholder="Search description, department or category…" value={q} />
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
                  { value: 'year_desc', label: 'Year (newest first)' },
                  { value: 'year_asc', label: 'Year (oldest first)' },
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

      <SectionCard
        title="Allocation Records"
        subtitle="Each row is an appropriation tied to a department, category and fiscal year"
        action={<ExportButtons rows={exportRows} filename="lipa-budget-records-filtered" showPdf={false} />}
      >
        {rows.length === 0 ? (
          <EmptyState title="No budget records match your filters" body="Try clearing one or more filters, or search a different term." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Department</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th className="text-right">Allocated</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap font-bold">FY {r.year}</td>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{r.department_code}</span>
                      <span className="ml-1.5 hidden text-[10.5px] text-faint xl:inline">{r.department}</span>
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
                    <td className="max-w-[320px] truncate" title={r.description}>
                      {r.description}
                    </td>
                    <td className="whitespace-nowrap text-right font-semibold">{formatPeso(r.allocated_amount)}</td>
                    <td className="max-w-[180px] truncate text-[10.5px] text-faint" title={r.source}>
                      {r.source || '—'}
                    </td>
                    <td>
                      <span className={`chip ${statusClass(r.verification_status)}`}>{statusLabel(r.verification_status)}</span>
                    </td>
                    <td className="whitespace-nowrap text-[10.5px] text-faint">{formatDate(r.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/expenditures" className="card card-hover flex items-center gap-3 p-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-400/25 to-violet-600/10 text-violet-600 dark:text-violet-300">
            <Receipt className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold">Compare with Expenditures</p>
            <p className="truncate text-[10.5px] text-faint">See what was actually disbursed</p>
          </div>
          <ArrowUpRight className="ml-auto h-4 w-4 text-faint" />
        </Link>
        <Link href="/departments" className="card card-hover flex items-center gap-3 p-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
            <PiggyBank className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold">Department Allocation Tracking</p>
            <p className="truncate text-[10.5px] text-faint">Utilization and remaining balances</p>
          </div>
          <ArrowUpRight className="ml-auto h-4 w-4 text-faint" />
        </Link>
      </div>
    </div>
  );
}
