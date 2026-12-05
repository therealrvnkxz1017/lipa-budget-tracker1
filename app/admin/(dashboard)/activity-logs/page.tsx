import { Activity, User, Clock } from 'lucide-react';
import { getActivityLogs } from '@/lib/queries';
import { formatDateTime } from '@/lib/format';
import { PageHeader, SectionCard, EmptyState } from '@/components/ui';
import { ExportButtons } from '@/components/query-controls';

export const dynamic = 'force-dynamic';

export default async function ActivityLogsPage() {
  const logs = await getActivityLogs(300);

  const rows = logs.map((l) => ({
    ID: l.id,
    Timestamp: l.created_at,
    User: l.user_name || '—',
    Action: l.action,
    Entity: l.entity,
    'Entity ID': l.entity_id || '—',
    Details: l.details || '',
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Activity Logs"
        subtitle="An audit trail of every administrative action — logins, creates, updates, deletes, backups and restores."
      >
        <ExportButtons rows={rows} filename="lipa-activity-logs" label="Export Logs" />
      </PageHeader>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-faint">Total Entries</p>
          <p className="mt-1 text-2xl font-extrabold">{logs.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-faint">Unique Users</p>
          <p className="mt-1 text-2xl font-extrabold">{new Set(logs.map((l) => l.user_name)).size}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-faint">Latest Action</p>
          <p className="mt-1 truncate text-[13px] font-bold">{logs[0]?.action || '—'} {logs[0]?.entity || ''}</p>
        </div>
      </div>

      <SectionCard title="Audit Trail" subtitle={`Showing the ${logs.length} most recent actions.`}>
        {logs.length === 0 ? (
          <EmptyState title="No activity recorded" body="Administrative actions will appear here." icon={<Activity className="h-8 w-8" />} />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap text-soft">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3 w-3" /> {formatDateTime(l.created_at)}
                      </span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <User className="h-3 w-3 text-faint" /> {l.user_name || '—'}
                      </span>
                    </td>
                    <td>
                      <span className="chip chip-blue">{l.action}</span>
                    </td>
                    <td className="text-soft">{l.entity}{l.entity_id && l.entity_id !== '-' ? ` #${l.entity_id}` : ''}</td>
                    <td className="max-w-[360px] text-soft">{l.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
