export type FieldType = 'text' | 'number' | 'select' | 'date' | 'textarea' | 'email' | 'color';

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  optionSource?: 'departments' | 'categories' | 'projects' | 'years';
  min?: number;
  step?: string;
  placeholder?: string;
  hideInTable?: boolean;
  width?: string;
};

export type EntityConfig = {
  key: string;
  table: string;
  singular: string;
  plural: string;
  fields: Field[];
  listQuery: string;
  searchFields: string[];
  defaultOrder: string;
  labelField: string;
};

const STATUS_OPTS = [
  { value: 'verified', label: 'Verified' },
  { value: 'pending', label: 'Pending Verification' },
  { value: 'unverified', label: 'Unverified' },
];

export const entities: Record<string, EntityConfig> = {
  'budget-records': {
    key: 'budget-records',
    table: 'budget_records',
    singular: 'Budget Record',
    plural: 'Budget Records',
    labelField: 'description',
    searchFields: ['b.description', 'd.name', 'c.name'],
    defaultOrder: 'b.year DESC, b.allocated_amount DESC',
    listQuery: `SELECT b.*, d.name as department, d.code as department_code, c.name as category, c.color as category_color
      FROM budget_records b JOIN departments d ON d.id = b.department_id
      LEFT JOIN expenditure_categories c ON c.id = b.category_id`,
    fields: [
      { name: 'year', label: 'Fiscal Year', type: 'number', required: true, min: 2000, step: '1' },
      { name: 'department_id', label: 'Department', type: 'select', required: true, optionSource: 'departments' },
      { name: 'category_id', label: 'Category', type: 'select', optionSource: 'categories' },
      { name: 'allocated_amount', label: 'Allocated Amount (₱)', type: 'number', required: true, min: 0, step: '0.01' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'source', label: 'Source', type: 'text', placeholder: 'e.g. City Budget Office' },
      { name: 'verification_status', label: 'Verification Status', type: 'select', required: true, options: STATUS_OPTS },
    ],
  },
  expenditures: {
    key: 'expenditures',
    table: 'expenditure_records',
    singular: 'Expenditure Record',
    plural: 'Expenditure Records',
    labelField: 'description',
    searchFields: ['e.description', 'd.name', 'c.name', 'p.name'],
    defaultOrder: 'e.year DESC, e.amount DESC',
    listQuery: `SELECT e.*, d.name as department, d.code as department_code, c.name as category,
        c.color as category_color, p.name as project
      FROM expenditure_records e JOIN departments d ON d.id = e.department_id
      LEFT JOIN expenditure_categories c ON c.id = e.category_id
      LEFT JOIN projects p ON p.id = e.project_id`,
    fields: [
      { name: 'year', label: 'Fiscal Year', type: 'number', required: true, min: 2000, step: '1' },
      { name: 'department_id', label: 'Department', type: 'select', required: true, optionSource: 'departments' },
      { name: 'category_id', label: 'Category', type: 'select', optionSource: 'categories' },
      { name: 'project_id', label: 'Project (optional)', type: 'select', optionSource: 'projects' },
      { name: 'amount', label: 'Amount (₱)', type: 'number', required: true, min: 0, step: '0.01' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'expense_date', label: 'Expense Date', type: 'date' },
      { name: 'source', label: 'Source', type: 'text' },
      { name: 'verification_status', label: 'Verification Status', type: 'select', required: true, options: STATUS_OPTS },
    ],
  },
  departments: {
    key: 'departments',
    table: 'departments',
    singular: 'Department',
    plural: 'Departments',
    labelField: 'name',
    searchFields: ['name', 'code', 'head'],
    defaultOrder: 'name ASC',
    listQuery: 'SELECT * FROM departments',
    fields: [
      { name: 'name', label: 'Department Name', type: 'text', required: true },
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'head', label: 'Department Head', type: 'text' },
      { name: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  projects: {
    key: 'projects',
    table: 'projects',
    singular: 'Project',
    plural: 'Projects',
    labelField: 'name',
    searchFields: ['p.name', 'p.description', 'd.name'],
    defaultOrder: 'p.year DESC, p.allocated_amount DESC',
    listQuery: 'SELECT p.*, d.name as department, d.code as department_code FROM projects p LEFT JOIN departments d ON d.id = p.department_id',
    fields: [
      { name: 'name', label: 'Project Name', type: 'text', required: true },
      { name: 'department_id', label: 'Department', type: 'select', optionSource: 'departments' },
      { name: 'year', label: 'Fiscal Year', type: 'number', required: true, min: 2000, step: '1' },
      { name: 'allocated_amount', label: 'Allocated Amount (₱)', type: 'number', required: true, min: 0, step: '0.01' },
      { name: 'spent_amount', label: 'Spent Amount (₱)', type: 'number', min: 0, step: '0.01' },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        required: true,
        options: [
          { value: 'Ongoing', label: 'Ongoing' },
          { value: 'Completed', label: 'Completed' },
          { value: 'Delayed', label: 'Delayed' },
          { value: 'Cancelled', label: 'Cancelled' },
        ],
      },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'start_date', label: 'Start Date', type: 'date' },
      { name: 'end_date', label: 'End Date', type: 'date' },
      { name: 'verification_status', label: 'Verification Status', type: 'select', required: true, options: STATUS_OPTS },
    ],
  },
  categories: {
    key: 'categories',
    table: 'expenditure_categories',
    singular: 'Category',
    plural: 'Categories',
    labelField: 'name',
    searchFields: ['name', 'code'],
    defaultOrder: 'name ASC',
    listQuery: 'SELECT * FROM expenditure_categories',
    fields: [
      { name: 'name', label: 'Category Name', type: 'text', required: true },
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'color', label: 'Color', type: 'color' },
      { name: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  documents: {
    key: 'documents',
    table: 'financial_documents',
    singular: 'Document',
    plural: 'Documents',
    labelField: 'title',
    searchFields: ['title', 'description', 'source'],
    defaultOrder: 'year DESC, uploaded_at DESC',
    listQuery: 'SELECT * FROM financial_documents',
    fields: [
      { name: 'title', label: 'Document Title', type: 'text', required: true },
      {
        name: 'doc_type',
        label: 'Document Type',
        type: 'select',
        required: true,
        options: [
          { value: 'PDF', label: 'PDF' },
          { value: 'XLSX', label: 'Excel (XLSX)' },
          { value: 'DOCX', label: 'Word (DOCX)' },
          { value: 'CSV', label: 'CSV' },
        ],
      },
      { name: 'year', label: 'Fiscal Year', type: 'number', min: 2000, step: '1' },
      { name: 'source', label: 'Source Office', type: 'text' },
      { name: 'url', label: 'File URL / Path', type: 'text', placeholder: 'https://…' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'file_size', label: 'File Size', type: 'text', placeholder: 'e.g. 2.4 MB' },
      { name: 'verification_status', label: 'Verification Status', type: 'select', required: true, options: STATUS_OPTS },
    ],
  },
  reports: {
    key: 'reports',
    table: 'reports',
    singular: 'Saved Report',
    plural: 'Saved Reports',
    labelField: 'title',
    searchFields: ['title', 'report_type'],
    defaultOrder: 'created_at DESC',
    listQuery: 'SELECT * FROM reports',
    fields: [
      { name: 'title', label: 'Report Title', type: 'text', required: true },
      {
        name: 'report_type',
        label: 'Report Type',
        type: 'select',
        required: true,
        options: [
          { value: 'yearly-summary', label: 'Yearly Summary' },
          { value: 'department', label: 'Department Report' },
          { value: 'expenditure-breakdown', label: 'Expenditure Breakdown' },
          { value: 'comparison', label: 'Year Comparison' },
        ],
      },
      { name: 'params', label: 'Parameters (JSON / text)', type: 'textarea' },
      { name: 'created_by', label: 'Created By', type: 'text' },
    ],
  },
  feedback: {
    key: 'feedback',
    table: 'feedback',
    singular: 'Feedback',
    plural: 'Feedback',
    labelField: 'subject',
    searchFields: ['subject', 'message', 'name', 'email'],
    defaultOrder: 'created_at DESC',
    listQuery: 'SELECT * FROM feedback',
    fields: [
      { name: 'name', label: 'Name', type: 'text' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'subject', label: 'Subject', type: 'text', required: true },
      { name: 'message', label: 'Message', type: 'textarea', required: true },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        required: true,
        options: [
          { value: 'new', label: 'New' },
          { value: 'reviewed', label: 'Reviewed' },
          { value: 'resolved', label: 'Resolved' },
        ],
      },
    ],
  },
  'budget-years': {
    key: 'budget-years',
    table: 'budget_years',
    singular: 'Budget Year',
    plural: 'Budget Years',
    labelField: 'year',
    searchFields: ['year', 'notes'],
    defaultOrder: 'year DESC',
    listQuery: 'SELECT * FROM budget_years',
    fields: [
      { name: 'year', label: 'Fiscal Year', type: 'number', required: true, min: 2000, step: '1' },
      { name: 'total_budget', label: 'Total Budget (₱)', type: 'number', required: true, min: 0, step: '0.01' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      { name: 'source', label: 'Source', type: 'text' },
    ],
  },
  calendar: {
    key: 'calendar',
    table: 'budget_calendar',
    singular: 'Calendar Event',
    plural: 'Budget Calendar',
    labelField: 'title',
    searchFields: ['title', 'description', 'event_type'],
    defaultOrder: 'event_date ASC',
    listQuery: 'SELECT * FROM budget_calendar',
    fields: [
      { name: 'title', label: 'Event Title', type: 'text', required: true },
      { name: 'event_date', label: 'Event Date', type: 'date', required: true },
      {
        name: 'event_type',
        label: 'Event Type',
        type: 'select',
        required: true,
        options: [
          { value: 'Budget Period', label: 'Budget Period' },
          { value: 'Reporting', label: 'Reporting' },
          { value: 'Legislative', label: 'Legislative' },
          { value: 'Project', label: 'Project' },
        ],
      },
      { name: 'year', label: 'Fiscal Year', type: 'number', min: 2000, step: '1' },
      { name: 'description', label: 'Description', type: 'textarea' },
    ],
  },
};

export function getEntity(key: string): EntityConfig | null {
  return entities[key] || null;
}
