export function remainingBudget(allocated: number, expenditure: number): number {
  return (allocated || 0) - (expenditure || 0);
}

export function utilizationRate(allocated: number, expenditure: number): number {
  if (!allocated || allocated <= 0) return 0;
  return ((expenditure || 0) / allocated) * 100;
}

export function budgetDifference(allocated: number, expenditure: number): number {
  return (allocated || 0) - (expenditure || 0);
}

export function annualChange(current: number, previous: number): number {
  return (current || 0) - (previous || 0);
}

export function growthRate(current: number, previous: number): number {
  if (!previous || previous <= 0) return 0;
  return ((current - previous) / previous) * 100;
}

export function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export function safeDiv(a: number, b: number): number {
  if (!b || b === 0) return 0;
  return a / b;
}
