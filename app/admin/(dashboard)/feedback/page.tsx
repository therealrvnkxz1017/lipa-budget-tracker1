import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="feedback"
      title="Feedback Management"
      subtitle="Review, update the status of, and respond to public feedback and suggestions."
    />
  );
}
