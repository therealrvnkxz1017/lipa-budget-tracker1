// Tables included in a logical snapshot. `users` is intentionally excluded so a
// restore can never lock the administrator out, and `backups` is excluded so a
// snapshot never contains itself.
export const BACKUP_TABLES = [
  'departments',
  'expenditure_categories',
  'budget_years',
  'projects',
  'budget_records',
  'expenditure_records',
  'financial_documents',
  'budget_calendar',
  'feedback',
  'activity_logs',
  'reports',
] as const;
