import Link from 'next/link';
import {
  Landmark,
  ShieldCheck,
  Database,
  Eye,
  BookOpen,
  Layers,
  Scale,
  CircleHelp,
  ArrowUpRight,
} from 'lucide-react';
import { getSources } from '@/lib/queries';
import { PageHeader, SectionCard, InfoNote } from '@/components/ui';

export const dynamic = 'force-dynamic';

const GLOSSARY = [
  { term: 'Appropriation', def: 'The authorization granted by a legislative body to spend public funds for a specific purpose and period.' },
  { term: 'Allocation', def: 'The amount of the approved budget assigned to a department, program, project or category.' },
  { term: 'Expenditure', def: 'Funds actually disbursed or spent against an allocation during the reporting period.' },
  { term: 'Remaining Budget', def: 'The difference between the allocated amount and the expenditure recorded: Allocation − Expenditure.' },
  { term: 'Utilization Rate', def: 'The share of the allocation that has been spent: (Expenditure ÷ Allocation) × 100.' },
  { term: 'Fiscal Year', def: 'The 12-month accounting period used by government, in the Philippines typically January to December.' },
  { term: 'Budget Growth Rate', def: 'The percentage change in total budget between one fiscal year and the previous year.' },
  { term: 'Verification Status', def: 'A label indicating whether a record has been cross-checked against an official source (verified), is awaiting confirmation (pending), or has not been reviewed (unverified).' },
  { term: 'Source Document', def: 'The ordinance, resolution, report or official file that supports a budget or expenditure record.' },
  { term: 'Record Status', def: 'A label showing whether a record is verified against an official source, pending confirmation, or not yet reviewed.' },
];

const PRINCIPLES = [
  {
    icon: <Eye className="h-5 w-5" />,
    title: 'Transparency first',
    body: 'Every figure is paired with its fiscal year, reporting period, source reference and last-updated date so the public can trace where it came from.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5" />,
    title: 'Honest about status',
    body: 'Records are labeled verified, pending or unverified. Missing data is never silently treated as zero — gaps are shown as gaps.',
  },
  {
    icon: <Scale className="h-5 w-5" />,
    title: 'No invented figures',
    body: 'The platform never generates or estimates financial figures. Every number displayed comes from a record entered by an authorized administrator.',
  },
  {
    icon: <Layers className="h-5 w-5" />,
    title: 'Comparable over time',
    body: 'Historical records are kept year by year so residents can compare allocations, spending and growth across fiscal years.',
  },
];

export default async function AboutPage() {
  const sources = await getSources();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="About"
        title="About Lipa Budget Tracker"
        subtitle="A public transparency platform for exploring the historical budget allocations and expenditures of Lipa City, Batangas — where does the money go?"
      />

      <div className="card overflow-hidden">
        <div className="relative bg-gradient-to-br from-royal/90 via-royal to-midnight p-6 text-white sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-electric/30 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur">
              <Landmark className="h-3.5 w-3.5" /> Lipa City, Batangas
            </div>
            <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">Where does the money go?</h2>
            <p className="mt-3 text-[13px] leading-relaxed text-white/85">
              Lipa Budget Tracker makes historical government budget allocations and expenditures easy to explore. It brings
              allocations, spending, departments, projects and source documents together in one clear, searchable place — so
              residents, researchers and journalists can understand public spending without digging through stacks of paper.
            </p>
          </div>
        </div>
      </div>

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {PRINCIPLES.map((p) => (
          <div key={p.title} className="card card-hover p-5">
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
              {p.icon}
            </div>
            <h3 className="text-[13.5px] font-bold">{p.title}</h3>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-soft">{p.body}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SectionCard title="Data Source Information" subtitle="Where the figures in this tracker come from.">
          <div className="space-y-2">
            {sources.map((s, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[color:var(--line)] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <Database className="h-4 w-4 shrink-0 text-royal dark:text-sky" />
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold">{s.source || 'Unspecified source'}</p>
                    <p className="text-[10.5px] text-faint">
                      FY {s.first_year} – {s.last_year}
                    </p>
                  </div>
                </div>
                <span className="chip chip-blue">{s.records} records</span>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <InfoNote>
              Source references are retained for every budget and expenditure record. Administrators record the ordinance,
              resolution or report behind each figure. Official records should always be confirmed with the issuing office.
            </InfoNote>
          </div>
        </SectionCard>

        <SectionCard title="How the Numbers Work" subtitle="The calculations behind every figure.">
          <div className="space-y-3 text-[12px] leading-relaxed text-soft">
            <div className="rounded-2xl border border-[color:var(--line)] p-3.5">
              <p className="font-semibold text-ink dark:text-white">Remaining Budget</p>
              <p className="mt-0.5 font-mono text-[11.5px] text-royal dark:text-sky">Remaining = Allocation − Expenditure</p>
            </div>
            <div className="rounded-2xl border border-[color:var(--line)] p-3.5">
              <p className="font-semibold text-ink dark:text-white">Utilization Rate</p>
              <p className="mt-0.5 font-mono text-[11.5px] text-royal dark:text-sky">Utilization = (Expenditure ÷ Allocation) × 100</p>
            </div>
            <div className="rounded-2xl border border-[color:var(--line)] p-3.5">
              <p className="font-semibold text-ink dark:text-white">Annual Budget Change</p>
              <p className="mt-0.5 font-mono text-[11.5px] text-royal dark:text-sky">Change = Current Year − Previous Year</p>
            </div>
            <div className="rounded-2xl border border-[color:var(--line)] p-3.5">
              <p className="font-semibold text-ink dark:text-white">Growth Rate</p>
              <p className="mt-0.5 font-mono text-[11.5px] text-royal dark:text-sky">Growth = ((Current − Previous) ÷ Previous) × 100</p>
            </div>
            <p className="text-[11px] text-faint">
              When an allocation is zero or missing, utilization is shown as 0% rather than dividing by zero. Missing values are
              displayed as “—”, never as zero.
            </p>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Glossary of Terms" subtitle="Plain-language definitions of the budget terms used across the site.">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {GLOSSARY.map((g) => (
            <div key={g.term} className="rounded-2xl border border-[color:var(--line)] p-3.5">
              <p className="flex items-center gap-2 text-[12.5px] font-bold">
                <BookOpen className="h-3.5 w-3.5 text-royal dark:text-sky" /> {g.term}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-soft">{g.def}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="flex flex-wrap gap-2">
        <Link href="/faq" className="btn btn-primary !px-4 !py-2 text-[12px]">
          <CircleHelp className="h-4 w-4" /> Read the FAQ
        </Link>
        <Link href="/feedback" className="btn btn-glass !px-4 !py-2 text-[12px]">
          <ArrowUpRight className="h-4 w-4" /> Send Feedback
        </Link>
        <Link href="/documents" className="btn btn-glass !px-4 !py-2 text-[12px]">
          <Database className="h-4 w-4" /> Data Sources
        </Link>
      </div>
    </div>
  );
}
