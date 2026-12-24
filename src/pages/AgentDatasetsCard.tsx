import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAgentDatasets, useNewGoldenSet } from '../api/queries';
import type { Agent } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Mono, Spinner, Table, Td, TextField, Th, useToast, VerdictBadge } from '../components/ui';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

/**
 * The dataset versions that the agent's gates read: which sha256 each gate
 * ran with, how many gates and the last verdict. The current one is first.
 */
export function AgentDatasetsCard({ agent }: { agent: Agent }) {
  const datasets = useAgentDatasets(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team ?? null, agent.project) ?? false;

  return (
    <Card>
      <CardHeader title={t('Datasets')} actions={datasets.data && <span className="text-xs text-ink-muted">{t('suite')} {datasets.data.suite}</span>} />
      {datasets.error ? (
        <div className="p-4">
          <ErrorState error={datasets.error} />
        </div>
      ) : datasets.isPending ? (
        <Spinner />
      ) : (
        <Table pills>
          <thead>
            <tr>
              <Th>{t('Dataset version')}</Th>
              <Th>{t('sha256')}</Th>
              <Th>{t('Rows')}</Th>
              <Th>{t('Gates')}</Th>
              <Th>{t('Last verdict')}</Th>
            </tr>
          </thead>
          <tbody>
            {datasets.data.versions.map((use) => (
              <tr key={use.sha256} className="hover:bg-raised/50">
                <Td>
                  {use.asset_id !== null && use.asset_id !== undefined ? (
                    <Link to={`/datasets?tab=dataset&id=${use.asset_id}&v=${use.number}`} className="text-ink hover:text-link">
                      <Mono>{use.label}</Mono>
                    </Link>
                  ) : (
                    <Mono>{use.label}</Mono>
                  )}
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {use.source === 'suite' ? t('the suite file') : t('uploaded')}
                    {use.current && t(' · current: the next gate reads it')}
                  </p>
                </Td>
                <Td>
                  <Mono title={use.sha256}>{use.sha256.slice(0, 12)}</Mono>
                </Td>
                <Td>{use.rows ?? <span className="text-ink-muted">-</span>}</Td>
                <Td>{use.gates}</Td>
                <Td>
                  {use.last_gate_id ? (
                    <Link to={`/gates/${use.last_gate_id}`} className="inline-flex items-center gap-2">
                      <VerdictBadge verdict={use.last_verdict} />
                      {use.last_at && <span className="text-xs text-ink-muted">{formatDate(use.last_at)}</span>}
                    </Link>
                  ) : (
                    <span className="text-ink-muted">{t('no gate yet')}</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {canEdit && <NewGoldenSet agent={agent} />}
    </Card>
  );
}

/** A copy of the suite's dataset in the agent's project; the gates read it from now on. */
function NewGoldenSet({ agent }: { agent: Agent }) {
  const create = useNewGoldenSet(agent.project, agent.slug);
  const toast = useToast();
  const [name, setName] = useState(`${agent.slug}-golden`);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(name, {
      onSuccess: () => toast(t('{0}@1 created. The next gate of {1} reads it.', name, agent.slug), 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-t border-line p-4">
      <TextField
        label={t('New golden set for this agent')}
        required
        pattern="[a-z0-9][a-z0-9._-]*"
        value={name}
        onChange={(event) => setName(event.target.value)}
        hint={t('A copy of the suite\'s dataset in this project. Edit its rows on the Datasets page.')}
      />
      <Button type="submit" variant="primary" busy={create.isPending}>
        {t('Create and use')}
      </Button>
    </form>
  );
}
