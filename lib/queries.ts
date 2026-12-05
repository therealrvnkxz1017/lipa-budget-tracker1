import { query, queryOne } from './db';
import { utilizationRate, remainingBudget } from './calc';

export type DeptRow = {
  id: number;
  name: string;
  code: string;
  head: string | null;
  description: string | null;
};

export type CategoryRow = {
  id: number;
  name: string;
  code: string;
  color: string;
  description: string | null;
};

export type YearSummary = {
  year: number;
  totalBudget: number;
  totalExpenditure: number;
  remaining: number;
  utilization: number;
  budgetRecords: number;
  expenditureRecords: number;
  departments: number;
};

export async function getYears(): Promise<number[]> {
  const rows = await query<{ year: number }>(
    `SELECT year FROM (
       SELECT year FROM budget_years
       UNION SELECT year FROM budget_records
       UNION SELECT year FROM expenditure_records
       UNION SELECT year FROM projects
     ) AS yrs ORDER BY year DESC`
  );
  const years = rows.map((r) => Number(r.year)).filter((y) => Number.isFinite(y));
  // Always expose the current fiscal year so the UI has a valid selection
  // even when the database is completely empty.
  if (years.length === 0) return [new Date().getFullYear()];
  return years;
}

export async function getYearSummaries(): Promise<YearSummary[]> {
  const rows = await query<any>(
    `WITH yrs AS (
       SELECT year FROM budget_years
       UNION SELECT year FROM budget_records
       UNION SELECT year FROM expenditure_records
       UNION SELECT year FROM projects
     )
     SELECT y.year AS year,
      (SELECT COALESCE(SUM(allocated_amount),0) FROM budget_records br WHERE br.year = y.year) AS totalBudget,
      (SELECT COALESCE(SUM(amount),0) FROM expenditure_records er WHERE er.year = y.year) AS totalExpenditure,
      (SELECT COUNT(*) FROM budget_records br WHERE br.year = y.year) AS budgetRecords,
      (SELECT COUNT(*) FROM expenditure_records er WHERE er.year = y.year) AS expenditureRecords,
      (SELECT COUNT(DISTINCT department_id) FROM budget_records br WHERE br.year = y.year) AS departments
     FROM yrs y ORDER BY y.year ASC`
  );
  return rows.map((r) => ({
    year: Number(r.year),
    totalBudget: Number(r.totalbudget ?? r.totalBudget ?? 0),
    totalExpenditure: Number(r.totalexpenditure ?? r.totalExpenditure ?? 0),
    remaining: remainingBudget(Number(r.totalbudget ?? r.totalBudget ?? 0), Number(r.totalexpenditure ?? r.totalExpenditure ?? 0)),
    utilization: utilizationRate(Number(r.totalbudget ?? r.totalBudget ?? 0), Number(r.totalexpenditure ?? r.totalExpenditure ?? 0)),
    budgetRecords: Number(r.budgetrecords ?? r.budgetRecords ?? 0),
    expenditureRecords: Number(r.expenditurerecords ?? r.expenditureRecords ?? 0),
    departments: Number(r.departments ?? 0),
  }));
}

export async function getYearSummary(year: number): Promise<YearSummary> {
  const all = await getYearSummaries();
  return (
    all.find((y) => y.year === year) || {
      year,
      totalBudget: 0,
      totalExpenditure: 0,
      remaining: 0,
      utilization: 0,
      budgetRecords: 0,
      expenditureRecords: 0,
      departments: 0,
    }
  );
}

export async function getDepartments(): Promise<DeptRow[]> {
  return query<DeptRow>('SELECT * FROM departments ORDER BY name ASC');
}

export async function getCategories(): Promise<CategoryRow[]> {
  return query<CategoryRow>('SELECT * FROM expenditure_categories ORDER BY name ASC');
}

export type DeptBreakdown = {
  id: number;
  name: string;
  code: string;
  head: string | null;
  allocated: number;
  spent: number;
  remaining: number;
  utilization: number;
  projects: number;
};

export async function getDepartmentBreakdown(year: number): Promise<DeptBreakdown[]> {
  const rows = await query<any>(
    `SELECT d.id, d.name, d.code, d.head,
      COALESCE((SELECT SUM(allocated_amount) FROM budget_records b WHERE b.department_id = d.id AND b.year = $1),0) AS allocated,
      COALESCE((SELECT SUM(amount) FROM expenditure_records e WHERE e.department_id = d.id AND e.year = $1),0) AS spent,
      (SELECT COUNT(*) FROM projects p WHERE p.department_id = d.id AND p.year = $1) AS projects
     FROM departments d ORDER BY allocated DESC`,
    [year]
  );
  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    allocated: Number(r.allocated ?? 0),
    spent: Number(r.spent ?? 0),
    projects: Number(r.projects ?? 0),
    remaining: remainingBudget(Number(r.allocated ?? 0), Number(r.spent ?? 0)),
    utilization: utilizationRate(Number(r.allocated ?? 0), Number(r.spent ?? 0)),
  }));
}

export type CatBreakdown = {
  id: number;
  name: string;
  code: string;
  color: string;
  allocated: number;
  spent: number;
  share: number;
};

export async function getCategoryBreakdown(year: number): Promise<CatBreakdown[]> {
  const rows = await query<any>(
    `SELECT c.id, c.name, c.code, c.color,
      COALESCE((SELECT SUM(allocated_amount) FROM budget_records b WHERE b.category_id = c.id AND b.year = $1),0) AS allocated,
      COALESCE((SELECT SUM(amount) FROM expenditure_records e WHERE e.category_id = c.id AND e.year = $1),0) AS spent
     FROM expenditure_categories c ORDER BY spent DESC`,
    [year]
  );
  const normalized = rows.map((r) => ({
    ...r,
    id: Number(r.id),
    allocated: Number(r.allocated ?? 0),
    spent: Number(r.spent ?? 0),
  }));
  const total = normalized.reduce((s, r) => s + r.spent, 0);
  return normalized.map((r) => ({ ...r, share: total > 0 ? (r.spent / total) * 100 : 0 }));
}

export async function getMonthlyTrend(year: number) {
  const rows = await query<{ month: number; amount: number }>(
    `SELECT EXTRACT(MONTH FROM expense_date)::int AS month, COALESCE(SUM(amount),0) AS amount
     FROM expenditure_records WHERE year = $1 AND expense_date IS NOT NULL GROUP BY month ORDER BY month`,
    [year]
  );
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names.map((m, i) => ({
    month: m,
    amount: Number(rows.find((r) => Number(r.month) === i + 1)?.amount || 0),
  }));
}

export async function getRecentRecords(limit = 8) {
  return query<any>(
    `SELECT * FROM (
       SELECT 'expenditure' AS kind, e.id, e.description AS title, d.name AS department, e.amount, e.year,
              e.updated_at, e.verification_status
       FROM expenditure_records e JOIN departments d ON d.id = e.department_id
       UNION ALL
       SELECT 'budget' AS kind, b.id, b.description AS title, d.name AS department, b.allocated_amount AS amount, b.year,
              b.updated_at, b.verification_status
       FROM budget_records b JOIN departments d ON d.id = b.department_id
     ) AS recent ORDER BY updated_at DESC, id DESC LIMIT $1`,
    [limit]
  );
}

export type BudgetRecordRow = {
  id: number;
  year: number;
  department_id: number;
  department: string;
  department_code: string;
  category_id: number | null;
  category: string | null;
  category_color: string | null;
  allocated_amount: number;
  description: string;
  source: string;
  verification_status: string;
  updated_at: string;
};

export async function getBudgetRecords(opts: {
  year?: number;
  departmentId?: number;
  categoryId?: number;
  q?: string;
  status?: string;
  minAmount?: number;
  sort?: string;
  limit?: number;
}): Promise<BudgetRecordRow[]> {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.year) {
    params.push(opts.year);
    where.push(`b.year = $${params.length}`);
  }
  if (opts.departmentId) {
    params.push(opts.departmentId);
    where.push(`b.department_id = $${params.length}`);
  }
  if (opts.categoryId) {
    params.push(opts.categoryId);
    where.push(`b.category_id = $${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`b.verification_status = $${params.length}`);
  }
  if (opts.minAmount !== undefined && opts.minAmount !== null) {
    params.push(opts.minAmount);
    where.push(`b.allocated_amount >= $${params.length}`);
  }
  if (opts.q) {
    const like = `%${opts.q}%`;
    params.push(like, like, like);
    where.push(`(b.description ILIKE $${params.length - 2} OR d.name ILIKE $${params.length - 1} OR c.name ILIKE $${params.length})`);
  }
  let order = 'b.year DESC, b.allocated_amount DESC';
  if (opts.sort === 'amount_asc') order = 'b.allocated_amount ASC';
  if (opts.sort === 'amount_desc') order = 'b.allocated_amount DESC';
  if (opts.sort === 'year_asc') order = 'b.year ASC';
  if (opts.sort === 'year_desc') order = 'b.year DESC';
  if (opts.sort === 'dept') order = 'd.name ASC';
  params.push(opts.limit || 500);
  const sql = `SELECT b.*, d.name AS department, d.code AS department_code, c.name AS category, c.color AS category_color
    FROM budget_records b JOIN departments d ON d.id = b.department_id
    LEFT JOIN expenditure_categories c ON c.id = b.category_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${order} LIMIT $${params.length}`;
  return query<BudgetRecordRow>(sql, params);
}

export type ExpenditureRow = {
  id: number;
  year: number;
  department_id: number;
  department: string;
  department_code: string;
  category_id: number | null;
  category: string | null;
  category_color: string | null;
  project_id: number | null;
  project: string | null;
  amount: number;
  description: string;
  expense_date: string;
  source: string;
  verification_status: string;
  updated_at: string;
};

export async function getExpenditureRecords(opts: {
  year?: number;
  departmentId?: number;
  categoryId?: number;
  projectId?: number;
  q?: string;
  status?: string;
  minAmount?: number;
  maxAmount?: number;
  sort?: string;
  limit?: number;
}): Promise<ExpenditureRow[]> {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.year) {
    params.push(opts.year);
    where.push(`e.year = $${params.length}`);
  }
  if (opts.departmentId) {
    params.push(opts.departmentId);
    where.push(`e.department_id = $${params.length}`);
  }
  if (opts.categoryId) {
    params.push(opts.categoryId);
    where.push(`e.category_id = $${params.length}`);
  }
  if (opts.projectId) {
    params.push(opts.projectId);
    where.push(`e.project_id = $${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`e.verification_status = $${params.length}`);
  }
  if (opts.minAmount !== undefined && opts.minAmount !== null) {
    params.push(opts.minAmount);
    where.push(`e.amount >= $${params.length}`);
  }
  if (opts.maxAmount !== undefined && opts.maxAmount !== null) {
    params.push(opts.maxAmount);
    where.push(`e.amount <= $${params.length}`);
  }
  if (opts.q) {
    const like = `%${opts.q}%`;
    params.push(like, like, like, like);
    where.push(
      `(e.description ILIKE $${params.length - 3} OR d.name ILIKE $${params.length - 2} OR c.name ILIKE $${params.length - 1} OR p.name ILIKE $${params.length})`
    );
  }
  let order = 'e.year DESC, e.amount DESC';
  if (opts.sort === 'amount_asc') order = 'e.amount ASC';
  if (opts.sort === 'amount_desc') order = 'e.amount DESC';
  if (opts.sort === 'date_desc') order = 'e.expense_date DESC';
  if (opts.sort === 'date_asc') order = 'e.expense_date ASC';
  if (opts.sort === 'dept') order = 'd.name ASC';
  params.push(opts.limit || 500);
  const sql = `SELECT e.*, d.name AS department, d.code AS department_code, c.name AS category,
      c.color AS category_color, p.name AS project
    FROM expenditure_records e JOIN departments d ON d.id = e.department_id
    LEFT JOIN expenditure_categories c ON c.id = e.category_id
    LEFT JOIN projects p ON p.id = e.project_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${order} LIMIT $${params.length}`;
  return query<ExpenditureRow>(sql, params);
}

export async function getProjects(opts: { year?: number; departmentId?: number; status?: string; q?: string } = {}) {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.year) {
    params.push(opts.year);
    where.push(`p.year = $${params.length}`);
  }
  if (opts.departmentId) {
    params.push(opts.departmentId);
    where.push(`p.department_id = $${params.length}`);
  }
  if (opts.status) {
    params.push(opts.status);
    where.push(`p.status = $${params.length}`);
  }
  if (opts.q) {
    const like = `%${opts.q}%`;
    params.push(like, like);
    where.push(`(p.name ILIKE $${params.length - 1} OR p.description ILIKE $${params.length})`);
  }
  return query<any>(
    `SELECT p.*, d.name AS department, d.code AS department_code
     FROM projects p LEFT JOIN departments d ON d.id = p.department_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY p.year DESC, p.allocated_amount DESC`,
    params
  );
}

export async function getDocuments(opts: { year?: number; docType?: string; q?: string } = {}) {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.year) {
    params.push(opts.year);
    where.push(`year = $${params.length}`);
  }
  if (opts.docType) {
    params.push(opts.docType);
    where.push(`doc_type = $${params.length}`);
  }
  if (opts.q) {
    const like = `%${opts.q}%`;
    params.push(like, like, like);
    where.push(`(title ILIKE $${params.length - 2} OR description ILIKE $${params.length - 1} OR source ILIKE $${params.length})`);
  }
  return query<any>(
    `SELECT * FROM financial_documents ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY year DESC, uploaded_at DESC`,
    params
  );
}

export async function getCalendar(opts: { year?: number } = {}) {
  if (opts.year) {
    return query<any>('SELECT * FROM budget_calendar WHERE year = $1 ORDER BY event_date ASC', [opts.year]);
  }
  return query<any>('SELECT * FROM budget_calendar ORDER BY event_date ASC');
}

export async function getFeedback() {
  return query<any>('SELECT * FROM feedback ORDER BY created_at DESC');
}

export async function getActivityLogs(limit = 100) {
  return query<any>('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT $1', [limit]);
}

export async function getBackups() {
  // Never return the (potentially huge) JSONB payload to list views.
  return query<any>(
    `SELECT id, filename, size, note, created_by, created_at FROM backups ORDER BY created_at DESC`
  );
}

export async function getReports() {
  return query<any>('SELECT * FROM reports ORDER BY created_at DESC');
}

export async function getAdminStats() {
  const one = async (sql: string) => {
    const row = await queryOne<any>(sql);
    return Number(row?.c ?? 0);
  };
  const [
    budgetRecords,
    expenditureRecords,
    departments,
    projects,
    documents,
    categories,
    feedback,
    newFeedback,
    pendingBudget,
    pendingExpenditure,
    logs,
    backups,
    totalBudgetRow,
    totalExpenditureRow,
  ] = await Promise.all([
    one('SELECT COUNT(*) AS c FROM budget_records'),
    one('SELECT COUNT(*) AS c FROM expenditure_records'),
    one('SELECT COUNT(*) AS c FROM departments'),
    one('SELECT COUNT(*) AS c FROM projects'),
    one('SELECT COUNT(*) AS c FROM financial_documents'),
    one('SELECT COUNT(*) AS c FROM expenditure_categories'),
    one('SELECT COUNT(*) AS c FROM feedback'),
    one("SELECT COUNT(*) AS c FROM feedback WHERE status = 'new'"),
    one("SELECT COUNT(*) AS c FROM budget_records WHERE verification_status = 'pending'"),
    one("SELECT COUNT(*) AS c FROM expenditure_records WHERE verification_status = 'pending'"),
    one('SELECT COUNT(*) AS c FROM activity_logs'),
    one('SELECT COUNT(*) AS c FROM backups'),
    queryOne<any>('SELECT COALESCE(SUM(allocated_amount),0) AS c FROM budget_records'),
    queryOne<any>('SELECT COALESCE(SUM(amount),0) AS c FROM expenditure_records'),
  ]);
  return {
    budgetRecords,
    expenditureRecords,
    departments,
    projects,
    documents,
    categories,
    feedback,
    newFeedback,
    pendingRecords: pendingBudget + pendingExpenditure,
    logs,
    backups,
    totalBudget: Number(totalBudgetRow?.c ?? 0),
    totalExpenditure: Number(totalExpenditureRow?.c ?? 0),
  };
}

export async function getVerificationBreakdown() {
  return query<{ status: string; count: number }>(
    `SELECT verification_status AS status, COUNT(*) AS count FROM (
      SELECT verification_status FROM budget_records
      UNION ALL SELECT verification_status FROM expenditure_records
    ) AS v GROUP BY verification_status`
  );
}

export async function getTopExpenditures(limit = 10, year?: number) {
  if (year) {
    return query<any>(
      `SELECT e.*, d.name AS department, c.name AS category, c.color AS category_color
       FROM expenditure_records e JOIN departments d ON d.id = e.department_id
       LEFT JOIN expenditure_categories c ON c.id = e.category_id
       WHERE e.year = $1 ORDER BY e.amount DESC LIMIT $2`,
      [year, limit]
    );
  }
  return query<any>(
    `SELECT e.*, d.name AS department, c.name AS category, c.color AS category_color
     FROM expenditure_records e JOIN departments d ON d.id = e.department_id
     LEFT JOIN expenditure_categories c ON c.id = e.category_id
     ORDER BY e.amount DESC LIMIT $1`,
    [limit]
  );
}

export async function getDepartmentRanking(year: number) {
  const rows = await getDepartmentBreakdown(year);
  return rows.sort((a, b) => b.spent - a.spent);
}

export async function getSources() {
  return query<any>(
    `SELECT source, COUNT(*) AS records, MIN(year) AS first_year, MAX(year) AS last_year
     FROM (SELECT source, year FROM budget_records UNION ALL SELECT source, year FROM expenditure_records) AS s
     GROUP BY source ORDER BY records DESC`
  );
}

export async function getInsights(year: number) {
  const summaries = await getYearSummaries();
  const current = summaries.find((s) => s.year === year);
  const prev = summaries.find((s) => s.year === year - 1);
  const [depts, cats] = await Promise.all([getDepartmentBreakdown(year), getCategoryBreakdown(year)]);
  const topDept = depts[0];
  const topCat = cats[0];
  const over = depts.filter((d) => d.utilization > 100);
  const under = depts.filter((d) => d.utilization > 0 && d.utilization < 80);
  const out: { title: string; body: string; tone: 'blue' | 'green' | 'amber' | 'red' | 'violet' }[] = [];

  if (!current) return out;

  if (prev && prev.totalBudget > 0) {
    const change = current.totalBudget - prev.totalBudget;
    const rate = (change / prev.totalBudget) * 100;
    out.push({
      title: `Budget ${change >= 0 ? 'grew' : 'declined'} by ${Math.abs(rate).toFixed(1)}% in FY ${year}`,
      body: `Total allocation moved from ${formatShort(prev.totalBudget)} in FY ${year - 1} to ${formatShort(
        current.totalBudget
      )} in FY ${year}, a change of ${formatShort(Math.abs(change))}.`,
      tone: change >= 0 ? 'blue' : 'amber',
    });
  }

  out.push({
    title: `Overall utilization stands at ${current.utilization.toFixed(1)}%`,
    body: `Of the ${formatShort(current.totalBudget)} allocated for FY ${year}, ${formatShort(
      current.totalExpenditure
    )} has been recorded as spent, leaving ${formatShort(current.remaining)} ${
      current.remaining < 0 ? 'in overspending' : 'unspent'
    }.`,
    tone: current.utilization > 100 ? 'red' : current.utilization > 90 ? 'amber' : 'green',
  });

  if (topDept) {
    out.push({
      title: `${topDept.name} receives the largest allocation`,
      body: `${topDept.name} holds ${formatShort(topDept.allocated)} of the FY ${year} budget and has recorded ${formatShort(
        topDept.spent
      )} in expenditures (${topDept.utilization.toFixed(1)}% utilization).`,
      tone: 'blue',
    });
  }

  if (topCat) {
    out.push({
      title: `${topCat.name} is the top spending category`,
      body: `Expenditures under ${topCat.name} total ${formatShort(topCat.spent)}, representing ${topCat.share.toFixed(
        1
      )}% of all recorded FY ${year} spending.`,
      tone: 'violet',
    });
  }

  if (over.length) {
    out.push({
      title: `${over.length} department${over.length > 1 ? 's' : ''} exceeded their allocation`,
      body: `${over.map((d) => d.code).join(', ')} recorded expenditures above 100% of the allocated budget. Review the related records for possible reallocation or supplemental budget.`,
      tone: 'red',
    });
  }

  if (under.length) {
    out.push({
      title: `${under.length} department${under.length > 1 ? 's' : ''} below 80% utilization`,
      body: `${under.map((d) => d.code).join(', ')} have spent less than 80% of their allocation as of the latest recorded data.`,
      tone: 'amber',
    });
  }

  return out;
}

function formatShort(n: number) {
  if (Math.abs(n) >= 1_000_000_000) return `\u20b1${(n / 1_000_000_000).toFixed(2)}B`;
  if (Math.abs(n) >= 1_000_000) return `\u20b1${(n / 1_000_000).toFixed(1)}M`;
  return `\u20b1${n.toLocaleString('en-PH')}`;
}
