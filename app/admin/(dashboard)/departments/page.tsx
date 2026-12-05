import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="departments"
      title="Manage Departments"
      subtitle="Maintain the list of city departments, their codes and heads."
    />
  );
}
