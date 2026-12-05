import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="projects"
      title="Manage Projects"
      subtitle="Track project allocations, spending, timelines and completion status."
    />
  );
}
