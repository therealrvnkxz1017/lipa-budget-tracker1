import { AdminEntityPage } from '@/components/admin-entity-page';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <AdminEntityPage
      entityKey="expenditures"
      title="Manage Expenditures"
      subtitle="Record and maintain expenditure transactions, including amounts, dates and verification status."
    />
  );
}
