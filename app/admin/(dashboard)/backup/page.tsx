import { HardDriveDownload, ShieldCheck, Clock, Database } from 'lucide-react';
import { getBackups } from '@/lib/queries';
import { PageHeader, StatCard, InfoNote } from '@/components/ui';
import { BackupManager } from '@/components/backup-manager';

export const dynamic = 'force-dynamic';

export default async function BackupPage() {
  const backups = await getBackups();
  const latest = backups[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Backup & Restore"
        subtitle="Create timestamped snapshots of the entire database and restore a previous state when needed."
      />

      <div className="stagger grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Stored Backups" value={String(backups.length)} sub="Available restore points" icon={<HardDriveDownload className="h-5 w-5" />} tone="blue" />
        <StatCard label="Latest Backup" value={latest ? latest.size || '—' : 'None'} sub={latest ? latest.filename : 'No backups yet'} icon={<Database className="h-5 w-5" />} tone="violet" />
        <StatCard label="Created By" value={latest?.created_by || '—'} sub="Most recent backup author" icon={<ShieldCheck className="h-5 w-5" />} tone="green" />
        <StatCard label="Restore Points" value={String(backups.length)} sub="Each can fully restore data" icon={<Clock className="h-5 w-5" />} tone="amber" />
      </div>

      <InfoNote>
        Backups store a full JSON snapshot of every table inside the PostgreSQL database itself
        (<span className="font-mono">backups.data</span>), so no server disk is required. Restoring replaces the live
        tables with the snapshot contents inside a single transaction. Always create a fresh backup before restoring an older one.
      </InfoNote>

      <BackupManager backups={backups} />
    </div>
  );
}
