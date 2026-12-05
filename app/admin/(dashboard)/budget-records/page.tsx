import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="budget-records"
      title="Manage Budget Records"
      subtitle="Create, edit and delete historical budget allocations. Changes appear immediately across the public site."
    />
  );
}
