import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="reports"
      title="Manage Saved Reports"
      subtitle="Save report definitions and parameters for reuse. Saved reports appear on the public Reports page."
    />
  );
}
