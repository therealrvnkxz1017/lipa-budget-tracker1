import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { PageHeader, InfoNote } from '@/components/ui';
import { AccountSettings } from '@/components/account-settings';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Account Settings"
        subtitle="Update your administrator profile and change your password."
      />
      <InfoNote>
        Changes to your name and email take effect immediately. If you change your password, you will stay signed in for the
        current session.
      </InfoNote>
      <AccountSettings user={{ name: session.name, email: session.email, role: session.role }} />
    </div>
  );
}
