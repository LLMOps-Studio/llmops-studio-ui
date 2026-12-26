import { useArchive, useArchived } from '../api/archive';
import type { ArchivedThing } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

const KINDS: Record<ArchivedThing['kind'], string> = {
  agent: t('Agent'),
  asset: t('Dataset or corpus'),
  prompt: t('Prompt'),
  workflow: t('Workflow'),
  team: t('Team'),
  suite: t('Own gate'),
  check_service: t('Check service'),
  import: t('Trace file'),
};

/** What is archived, and the way back. */
export function ArchivedCard() {
  const archived = useArchived(true);
  const archive = useArchive();
  const toast = useToast();
  const restore = (thing: ArchivedThing) =>
    archive.mutate(
      { kind: thing.kind, key: thing.key, project: thing.project, archived: false },
      { onSuccess: () => toast(t('{0} is back.', thing.name), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Archived in the projects')} />
      {archived.error ? (
        <ErrorState error={archived.error} />
      ) : !archived.data ? (
        <Spinner />
      ) : archived.data.length === 0 ? (
        <EmptyState title={t('Nothing is archived.')} />
      ) : (
        <Table aria-label={t('Archived in the projects')}>
          <thead>
            <tr>
              <Th>{t('Name')}</Th>
              <Th>{t('What')}</Th>
              <Th>{t('Project')}</Th>
              <Th>{t('Archived')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {archived.data.map((thing) => (
              <tr key={`${thing.kind}/${thing.project}/${thing.key}`}>
                <Td className="font-semibold text-strong">{thing.name}</Td>
                <Td>{KINDS[thing.kind]}</Td>
                <Td>{thing.project ?? '–'}</Td>
                <Td>{thing.archived_at && formatAgo(thing.archived_at)}</Td>
                <Td>
                  <span className="flex justify-end">
                    <Button size="sm" aria-label={t('Restore {0}', thing.name)} onClick={() => restore(thing)}>
                      {t('Restore')}
                    </Button>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
