import Link from 'next/link';
import { MessageSquarePlus, ShieldCheck, Mail, Clock, Lightbulb, ArrowUpRight } from 'lucide-react';
import { PageHeader, SectionCard, InfoNote } from '@/components/ui';
import { FeedbackForm } from '@/components/feedback-form';

export const dynamic = 'force-dynamic';

export default function FeedbackPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Feedback & Suggestions"
        title="Share Your Feedback"
        subtitle="Found an error, a missing record or a broken link? Have an idea to make the tracker clearer? We'd love to hear from you."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Send a Message" subtitle="Your feedback is stored securely and reviewed by administrators.">
            <FeedbackForm />
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="What to Report" subtitle="Feedback that helps most.">
            <div className="space-y-3 text-[12px] leading-relaxed text-soft">
              <div className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span><strong className="text-ink dark:text-white">Data corrections.</strong> A figure that looks wrong or a record tied to the wrong department or year.</span>
              </div>
              <div className="flex gap-2.5">
                <MessageSquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-royal dark:text-sky" />
                <span><strong className="text-ink dark:text-white">Missing records.</strong> A budget item, project or document that should be included.</span>
              </div>
              <div className="flex gap-2.5">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span><strong className="text-ink dark:text-white">Suggestions.</strong> Ideas for clearer charts, better filters or new comparisons.</span>
              </div>
              <div className="flex gap-2.5">
                <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <span><strong className="text-ink dark:text-white">Broken links.</strong> A source document that won’t open or a page that fails to load.</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="How It Works" subtitle="What happens after you submit.">
            <div className="space-y-3 text-[12px] leading-relaxed text-soft">
              <div className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-electric/15 text-[10px] font-bold text-royal dark:text-sky">1</span>
                <span>Your message is saved with a “new” status.</span>
              </div>
              <div className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-electric/15 text-[10px] font-bold text-royal dark:text-sky">2</span>
                <span>An administrator reviews it in the feedback management panel.</span>
              </div>
              <div className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-electric/15 text-[10px] font-bold text-royal dark:text-sky">3</span>
                <span>Valid corrections are applied and logged in the activity log.</span>
              </div>
            </div>
          </SectionCard>

          <InfoNote>
            <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> For official records, contact the issuing office directly.</span>
            <span className="mt-1 flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> This prototype does not send email replies.</span>
          </InfoNote>

          <Link href="/faq" className="btn btn-glass w-full !px-4 !py-2 text-[12px]">
            Check the FAQ first
          </Link>
        </div>
      </div>
    </div>
  );
}
