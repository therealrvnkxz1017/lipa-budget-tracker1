import { getEntity } from '@/lib/entities';
import { query } from '@/lib/db';
import { getOptionMap } from '@/lib/admin-options';
import { AdminCrudTable } from './admin-crud';
import { PageHeader } from './ui';

export async function AdminEntityPage({
  entityKey,
  title,
  subtitle,
}: {
  entityKey: string;
  title: string;
  subtitle: string;
}) {
  const config = getEntity(entityKey);
  if (!config) {
    return <div className="card p-6 text-sm">Unknown entity: {entityKey}</div>;
  }
  const rows = await query(`${config.listQuery} ORDER BY ${config.defaultOrder}`);
  const options = await getOptionMap();

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Admin" title={title} subtitle={subtitle} />
      <AdminCrudTable
        entityKey={entityKey}
        singular={config.singular}
        plural={config.plural}
        fields={config.fields}
        labelField={config.labelField}
        initialRows={rows}
        options={options}
      />
    </div>
  );
}
