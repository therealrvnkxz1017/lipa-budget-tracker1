import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="categories"
      title="Manage Categories"
      subtitle="Maintain expenditure categories and their chart colors."
    />
  );
}
