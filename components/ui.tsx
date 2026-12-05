import { statusClass, statusLabel } from '@/lib/format';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="animate-fadeUp">
        {eyebrow && (
          <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.2em] text-royal dark:text-sky">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-soft">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'blue',
  progress,
  delta,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'violet';
  progress?: number;
  delta?: { value: string; positive: boolean };
}) {
  const tones: Record<string, string> = {
    blue: 'from-electric/25 to-royal/10 text-royal dark:text-sky',
    green: 'from-emerald-400/25 to-emerald-600/10 text-emerald-600 dark:text-emerald-300',
    amber: 'from-amber-400/25 to-amber-600/10 text-amber-600 dark:text-amber-300',
    red: 'from-rose-400/25 to-rose-600/10 text-rose-600 dark:text-rose-300',
    violet: 'from-violet-400/25 to-violet-600/10 text-violet-600 dark:text-violet-300',
  };
  return (
    <div className="card card-hover relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br from-electric/20 to-transparent blur-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-faint">{label}</p>
          <p className="mt-2 truncate text-[24px] font-extrabold leading-none tracking-tight sm:text-[26px]">{value}</p>
          {sub && <p className="mt-2 text-[11.5px] leading-snug text-soft">{sub}</p>}
        </div>
        {icon && (
          <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${tones[tone]}`}>
            {icon}
          </div>
        )}
      </div>
      {typeof progress === 'number' && (
        <div className="mt-4">
          <div className={`progress ${progress > 100 ? 'danger' : progress > 90 ? 'warn' : ''}`}>
            <span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-faint">
            <span>Utilization</span>
            <span>{progress.toFixed(1)}%</span>
          </div>
        </div>
      )}
      {delta && (
        <p className={`mt-3 text-[11px] font-semibold ${delta.positive ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
          {delta.value}
        </p>
      )}
    </div>
  );
}

export function Badge({ status }: { status: string }) {
  return <span className={`chip ${statusClass(status)}`}>{statusLabel(status)}</span>;
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[15px] font-bold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[11.5px] text-faint">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[color:var(--line)] px-6 py-12 text-center">
      {icon && <div className="mb-3 text-faint">{icon}</div>}
      <p className="text-sm font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-sm text-xs text-faint">{body}</p>}
    </div>
  );
}

export function InfoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-soft flex items-start gap-3 rounded-2xl px-4 py-3 text-[11.5px] leading-relaxed text-soft">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-electric/15 text-[10px] font-bold text-royal dark:text-sky">
        i
      </span>
      <div>{children}</div>
    </div>
  );
}
