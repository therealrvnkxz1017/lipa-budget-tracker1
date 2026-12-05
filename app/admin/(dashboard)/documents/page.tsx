import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="documents"
      title="Manage Financial Documents"
      subtitle="Add and maintain source documents, ordinances and reports with their links and verification status."
    />
  );
}
