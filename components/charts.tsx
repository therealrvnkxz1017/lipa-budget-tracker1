'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  RadialBarChart,
  RadialBar,
  ComposedChart,
} from 'recharts';
import { formatPeso } from '@/lib/format';

const AXIS = { tickLine: false, axisLine: false } as const;

function compact(n: number) {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(0)}M`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return `${n}`;
}

const tooltipStyle = {
  contentStyle: {
    borderRadius: 14,
    border: '1px solid var(--glass-border)',
    background: 'var(--glass-strong)',
    backdropFilter: 'blur(20px)',
    boxShadow: 'var(--shadow-lg)',
    color: 'var(--text)',
    fontSize: 12,
  },
  labelStyle: { color: 'var(--text)', fontWeight: 700, marginBottom: 4 },
  itemStyle: { color: 'var(--text-soft)' },
};

export function DeptBarChart({ data, height = 320 }: { data: { name: string; allocated: number; spent: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16, top: 4, bottom: 4 }} barGap={2}>
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" tickFormatter={compact} {...AXIS} />
        <YAxis type="category" dataKey="name" width={112} {...AXIS} tick={{ fontSize: 10.5 }} />
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [formatPeso(Number(v)), n === 'allocated' ? 'Allocated' : 'Spent']} />
        <Legend iconType="circle" iconSize={7} />
        <Bar dataKey="allocated" name="Allocated" fill="#65B8FF" radius={[0, 6, 6, 0]} barSize={9} />
        <Bar dataKey="spent" name="Spent" fill="#1456A0" radius={[0, 6, 6, 0]} barSize={9} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendAreaChart({ data, height = 280 }: { data: { month: string; amount: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#278BFF" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#278BFF" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="month" {...AXIS} />
        <YAxis tickFormatter={compact} {...AXIS} width={52} />
        <Tooltip {...tooltipStyle} formatter={(v: any) => [formatPeso(Number(v)), 'Expenditure']} />
        <Area type="monotone" dataKey="amount" stroke="#278BFF" strokeWidth={2.5} fill="url(#areaBlue)" dot={{ r: 3, fill: '#278BFF' }} activeDot={{ r: 5 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CategoryPieChart({ data, height = 300 }: { data: { name: string; spent: number; color: string }[]; height?: number }) {
  const top = data.filter((d) => d.spent > 0).slice(0, 8);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={top} dataKey="spent" nameKey="name" innerRadius="52%" outerRadius="82%" paddingAngle={2} strokeWidth={0}>
          {top.map((d, i) => (
            <Cell key={i} fill={d.color || '#278BFF'} />
          ))}
        </Pie>
        <Tooltip {...tooltipStyle} formatter={(v: any) => [formatPeso(Number(v)), 'Spent']} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function YearlyComparisonChart({
  data,
  height = 300,
}: {
  data: { year: string; budget: number; expenditure: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="year" {...AXIS} />
        <YAxis tickFormatter={compact} {...AXIS} width={54} />
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [formatPeso(Number(v)), n === 'budget' ? 'Budget' : 'Expenditure']} />
        <Legend iconType="circle" iconSize={7} />
        <Bar dataKey="budget" name="Budget" fill="#65B8FF" radius={[8, 8, 0, 0]} barSize={26} />
        <Bar dataKey="expenditure" name="Expenditure" fill="#1456A0" radius={[8, 8, 0, 0]} barSize={26} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function MultiLineChart({
  data,
  series,
  height = 320,
}: {
  data: any[];
  series: { key: string; name: string; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 0, right: 14, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="year" {...AXIS} />
        <YAxis tickFormatter={compact} {...AXIS} width={54} />
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [formatPeso(Number(v)), n]} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
        {series.map((s) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function UtilizationChart({ data, height = 300 }: { data: { name: string; utilization: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="name" {...AXIS} tick={{ fontSize: 9.5 }} interval={0} angle={-28} textAnchor="end" height={54} />
        <YAxis tickFormatter={(v) => `${v}%`} {...AXIS} width={42} />
        <Tooltip {...tooltipStyle} formatter={(v: any) => [`${Number(v).toFixed(1)}%`, 'Utilization']} />
        <Bar dataKey="utilization" radius={[8, 8, 0, 0]} barSize={22}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.utilization > 100 ? '#EF4444' : d.utilization > 90 ? '#F59E0B' : '#278BFF'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RadialUtilization({ value, height = 200 }: { value: number; height?: number }) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ name: 'util', value: v, fill: '#278BFF' }]} startAngle={90} endAngle={-270}>
        <RadialBar dataKey="value" cornerRadius={20} background={{ fill: 'var(--track)' }} />
      </RadialBarChart>
    </ResponsiveContainer>
  );
}

export function CategoryComparisonChart({
  data,
  series,
  height = 320,
}: {
  data: any[];
  series: { key: string; name: string; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="name" {...AXIS} tick={{ fontSize: 9.5 }} interval={0} angle={-24} textAnchor="end" height={64} />
        <YAxis tickFormatter={compact} {...AXIS} width={54} />
        <Tooltip {...tooltipStyle} formatter={(v: any, n: any) => [formatPeso(Number(v)), n]} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[7, 7, 0, 0]} barSize={22} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
