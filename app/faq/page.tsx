import Link from 'next/link';
import { CircleHelp, BookOpen, ShieldCheck, Database, MessageSquarePlus, ArrowUpRight } from 'lucide-react';
import { PageHeader, SectionCard, InfoNote } from '@/components/ui';
import { FaqAccordion, FaqItem } from '@/components/faq-accordion';

export const dynamic = 'force-dynamic';

const FAQS: FaqItem[] = [
  {
    q: 'What is Lipa Budget Tracker?',
    a: 'Lipa Budget Tracker is a public transparency platform for exploring historical government budget allocations and expenditures of Lipa City, Batangas. It brings budget records, expenditures, departments, projects and source documents together so residents can understand where public money goes.',
  },
  {
    q: 'Is the data on this site official?',
    a: 'The platform displays records entered by authorized city administrators. Each record carries a verification status and a source reference. Always confirm final figures with the issuing office or official publications.',
  },
  {
    q: 'What does a verification status mean?',
    a: 'Each record is marked verified, pending or unverified. Verified means the figure has been cross-checked against an official source. Pending means it is awaiting confirmation. Unverified means it has not yet been reviewed. The status appears on record tables throughout the site.',
  },
  {
    q: 'How is “remaining budget” calculated?',
    a: 'Remaining budget equals the allocated amount minus the expenditure recorded: Remaining = Allocation − Expenditure. If expenditure exceeds allocation, the remaining amount is shown as a negative value and flagged.',
  },
  {
    q: 'How is the utilization rate calculated?',
    a: 'Utilization rate is the share of the allocation that has been spent: Utilization = (Expenditure ÷ Allocation) × 100. When an allocation is zero or missing, utilization is shown as 0% instead of dividing by zero.',
  },
  {
    q: 'How do you calculate budget growth between years?',
    a: 'Annual budget change is the current year’s total budget minus the previous year’s. The growth rate expresses that change as a percentage of the previous year: Growth = ((Current − Previous) ÷ Previous) × 100. If there is no previous year, growth is shown as 0%.',
  },
  {
    q: 'What do the verification statuses mean?',
    a: 'Verified means a record has been cross-checked against an official source. Pending means it is linked to a source but awaiting confirmation. Unverified means it has not yet been reviewed. Missing data is never treated as zero — it is shown as a gap.',
  },
  {
    q: 'Why do some records show “—” instead of a number?',
    a: 'A dash means the value is missing or not applicable, rather than zero. Treating missing data as zero would distort totals, so the tracker keeps gaps visible and honest.',
  },
  {
    q: 'Can I download or print reports?',
    a: 'Yes. Most pages offer CSV, Excel and PDF export buttons. The PDF option uses your browser’s print dialog and a dedicated print stylesheet to produce a clean, print-friendly layout. You can also build custom reports in the Reports section.',
  },
  {
    q: 'How do I search for a specific department or year?',
    a: 'Use the global search in the top bar, or the filters on the Budget Records, Expenditures, Departments and Projects pages. You can filter by fiscal year, department, category, status and keyword.',
  },
  {
    q: 'Can I compare multiple categories or years?',
    a: 'Yes. The Analytics & Comparisons page includes an interactive comparison tool. Select multiple fiscal years and categories to see side-by-side charts and totals, and switch between allocation and spending metrics.',
  },
  {
    q: 'Who can edit the data?',
    a: 'Only authenticated administrators can create, edit or delete records. Administrators sign in through the admin login and all changes are recorded in the activity log. Public visitors have read-only access plus the feedback form.',
  },
  {
    q: 'How is my feedback handled?',
    a: 'Feedback submitted through the Feedback page is stored securely and reviewed by administrators. Please do not include sensitive personal information. Feedback helps improve the clarity and accuracy of the tracker.',
  },
  {
    q: 'Does the site work on mobile and tablet?',
    a: 'Yes. The interface is responsive and adapts to desktop, iPad and mobile screens. It also supports light and dark mode, which you can toggle from the top bar.',
  },
];

export default function FaqPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="FAQ"
        title="Frequently Asked Questions"
        subtitle="Answers to common questions about the data, the calculations and how to use Lipa Budget Tracker."
      >
        <Link href="/feedback" className="btn btn-primary !px-4 !py-2 text-[12px]">
          <MessageSquarePlus className="h-4 w-4" /> Ask a Question
        </Link>
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FaqAccordion items={FAQS} />
        </div>

        <div className="space-y-5">
          <SectionCard title="Quick Answers" subtitle="The essentials at a glance.">
            <div className="space-y-3 text-[12px] leading-relaxed text-soft">
              <div className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>Every record carries a verification status and a source reference.</span>
              </div>
              <div className="flex gap-2.5">
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-royal dark:text-sky" />
                <span>Remaining = Allocation − Expenditure; Utilization = (Expenditure ÷ Allocation) × 100.</span>
              </div>
              <div className="flex gap-2.5">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <span>Every record keeps its fiscal year, source reference and last-updated date.</span>
              </div>
              <div className="flex gap-2.5">
                <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span>Missing values are shown as “—”, never silently treated as zero.</span>
              </div>
            </div>
          </SectionCard>

          <InfoNote>
            Can’t find what you’re looking for? Visit the About page for the glossary and calculation details, or send us a
            message through the Feedback page.
          </InfoNote>

          <div className="flex flex-col gap-2">
            <Link href="/about" className="btn btn-glass !px-4 !py-2 text-[12px]">
              <BookOpen className="h-4 w-4" /> About & Glossary
            </Link>
            <Link href="/documents" className="btn btn-glass !px-4 !py-2 text-[12px]">
              <Database className="h-4 w-4" /> Data Sources
            </Link>
            <Link href="/feedback" className="btn btn-glass !px-4 !py-2 text-[12px]">
              <ArrowUpRight className="h-4 w-4" /> Send Feedback
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
