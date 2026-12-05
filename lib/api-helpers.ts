import { NextResponse } from 'next/server';
import { getSession } from './auth';
import type { EntityConfig } from './entities';

export async function requireAdmin() {
  const session = await getSession();
  if (!session) return null;
  return session;
}

export function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized. Please sign in as administrator.' }, { status: 401 });
}

export function validatePayload(config: EntityConfig, body: any, partial = false) {
  const errors: string[] = [];
  const values: Record<string, any> = {};

  for (const field of config.fields) {
    const raw = body?.[field.name];
    const empty = raw === undefined || raw === null || String(raw).trim() === '';

    if (empty) {
      if (field.required && !partial) errors.push(`${field.label} is required.`);
      values[field.name] = field.type === 'number' ? null : null;
      continue;
    }

    if (field.type === 'number') {
      const n = Number(raw);
      if (Number.isNaN(n)) {
        errors.push(`${field.label} must be a valid number.`);
        continue;
      }
      if (field.min !== undefined && n < field.min) {
        errors.push(`${field.label} must be at least ${field.min}.`);
        continue;
      }
      values[field.name] = n;
    } else if (field.type === 'select' && field.optionSource) {
      const n = Number(raw);
      if (!Number.isInteger(n) || n <= 0) {
        errors.push(`${field.label} selection is invalid.`);
        continue;
      }
      values[field.name] = n;
    } else if (field.type === 'select' && Array.isArray(field.options) && field.options.length > 0) {
      const s = String(raw).trim();
      const allowed = field.options.map((o: any) => (typeof o === 'string' ? o : o.value));
      if (!allowed.includes(s)) {
        errors.push(`${field.label} must be one of: ${allowed.join(', ')}.`);
        continue;
      }
      values[field.name] = s;
    } else if (field.type === 'email') {
      const s = String(raw).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
        errors.push(`${field.label} must be a valid email address.`);
        continue;
      }
      values[field.name] = s;
    } else if (field.type === 'date') {
      const s = String(raw).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        errors.push(`${field.label} must be a valid date (YYYY-MM-DD).`);
        continue;
      }
      values[field.name] = s;
    } else {
      values[field.name] = String(raw).trim();
    }
  }

  return { values, errors };
}

export function hasUpdatedAt(table: string) {
  return !['departments', 'expenditure_categories', 'budget_calendar', 'feedback', 'users', 'reports', 'backups', 'financial_documents', 'activity_logs'].includes(table);
}
