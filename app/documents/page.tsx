import Link from 'next/link';
import {
  FileText,
  Download,
  ExternalLink,
  FolderOpen,
  ShieldCheck,
  Database,
  FileSpreadsheet,
  FileBarChart,
  File,
  Search,
} from 'lucide-react';
import { getDocuments, getSources, getYears } from '@/lib/queries';
import { formatDate } from '@/lib/format';
import { PageHeader, StatCard, SectionCard, Badge, EmptyState, InfoNote } from '@/components/ui';
import { FilterSearch, SelectNav, ClearFilters } from '@/components/query-controls';

export const dynamic = 'force-dynamic';

const DOC_TYPES = ['PDF', 'Excel', 'CSV', 'Report', 'Ordinance', 'Resolution'];

function docIcon(type: string) {
  const t = (type || '').toLowerCase();
  if (t.includes('excel') || t.includes('csv')) return <FileSpreadsheet className="h-5 w-5" />;
  if (t.includes('report')) return <FileBarChart className="h-5 w-5" />;
  if (t.includes('pdf')) return <FileText className="h-5 w-5" />;
  return <File className="h-5 w-5" />;
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: { year?: string; docType?: string; q?: string };
}) {
  const years = await getYears();
  const year = Number(searchParams.year) || undefined;
  const docType = searchParams.docType || undefined;
  const q = searchParams.q || undefined;

  const docs = await getDocuments({ year, docType, q });
  const sources = await getSources();
  const allDocs = await getDocuments({});

  const verified = allDocs.filter((d) => d.verification_status === 'verified').length;
  const pending = allDocs.filter((d) => d.verification_status === 'pending').length;

  const yearOptions = years.map((y) => ({ value: String(y), label: `FY ${y}` }));
  const typeOptions = DOC_TYPES.map((t) => ({ value: t, label: t }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Financial Documents"
        title="Document Library"
        subtitle="Browse source documents, ordinances, resolutions and reports that support the budget records in this tracker. Every document links back to its issuing office and verification status."
      />

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Documents in Library"
          value={String(allDocs.length)}
          sub="Across all fiscal years"
          icon={<FolderOpen className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Verified Documents"
          value={String(verified)}
          sub="Cross-checked against sources"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Pending Verification"
          value={String(pending)}
          sub="Awaiting source confirmation"
          icon={<FileText className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Data Sources"
          value={String(sources.length)}
          sub="Referenced issuing offices"
          icon={<Database className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <SectionCard
        title="Search & Filter Documents"
        subtitle="Narrow the library by fiscal year, document type or keyword."
        action={<ClearFilters keys={['year', 'docType', 'q']} />}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="label">Search</label>
            <FilterSearch placeholder="Search title, description or source…" value={q || ''} />
          </div>
          <SelectNav param="year" value={year ? String(year) : ''} options={yearOptions} label="Fiscal Year" allLabel="All Years" />
          <SelectNav param="docType" value={docType || ''} options={typeOptions} label="Document Type" allLabel="All Types" />
        </div>
      </SectionCard>

      <SectionCard
        title={`Document Library (${docs.length})`}
        subtitle="Click a document to open or download the source file."
      >
        {docs.length === 0 ? (
          <EmptyState
            title="No documents match your filters"
            body="Try clearing the search or selecting a different fiscal year."
            icon={<Search className="h-8 w-8" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {docs.map((d) => (
              <div key={d.id} className="card card-hover flex flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-electric/25 to-royal/10 text-royal dark:text-sky">
                    {docIcon(d.doc_type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold leading-snug">{d.title}</p>
                    <p className="mt-0.5 text-[11px] text-faint">
                      {d.doc_type} {d.file_size ? `· ${d.file_size}` : ''} {d.year ? `· FY ${d.year}` : ''}
                    </p>
                  </div>
                  <Badge status={d.verification_status} />
                </div>
                {d.description && <p className="line-clamp-3 text-[11.5px] leading-relaxed text-soft">{d.description}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[color:var(--line)] pt-3">
                  <span className="truncate text-[10.5px] text-faint">{d.source || 'Source not specified'}</span>
                  {d.url ? (
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-glass !px-3 !py-1.5 text-[11px]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open
                    </a>
                  ) : (
                    <span className="chip chip-amber">No file</span>
                  )}
                </div>
                <p className="text-[10px] text-faint">Uploaded {formatDate(d.uploaded_at)}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SectionCard title="Data Sources & References" subtitle="Where the figures in this tracker come from.">
          <div className="space-y-2">
            {sources.map((s, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[color:var(--line)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold">{s.source || 'Unspecified source'}</p>
                  <p className="text-[10.5px] text-faint">
                    FY {s.first_year} – {s.last_year}
                  </p>
                </div>
                <span className="chip chip-blue">{s.records} records</span>
              </div>
            ))}
            {sources.length === 0 && <EmptyState title="No sources recorded" />}
          </div>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard title="How to Read These Documents" subtitle="A quick guide to the library.">
            <ul className="space-y-2.5 text-[12px] leading-relaxed text-soft">
              <li className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>
                  <strong className="text-ink dark:text-white">Verified</strong> documents have been cross-checked against an
                  official source and can be treated as reliable references.
                </span>
              </li>
              <li className="flex gap-2.5">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span>
                  <strong className="text-ink dark:text-white">Pending</strong> documents are linked to a record but have not yet
                  been confirmed by the issuing office.
                </span>
              </li>
              <li className="flex gap-2.5">
                <Download className="mt-0.5 h-4 w-4 shrink-0 text-royal dark:text-sky" />
                <span>
                  Use <strong className="text-ink dark:text-white">Open</strong> to view the source file in a new tab. Documents
                  without a file are listed for reference only.
                </span>
              </li>
            </ul>
          </SectionCard>
          <InfoNote>
            Documents are published by authorized administrators and linked to their official source. Always consult the
            issuing office for authoritative copies.
          </InfoNote>
          <div className="flex flex-wrap gap-2">
            <Link href="/reports" className="btn btn-primary !px-4 !py-2 text-[12px]">
              <FileBarChart className="h-4 w-4" /> Generate a Report
            </Link>
            <Link href="/budget-records" className="btn btn-glass !px-4 !py-2 text-[12px]">
              Browse Budget Records
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
