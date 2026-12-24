import { useVersionGates } from '../api/queries';
import type { Agent } from '../api/types';
import { GateLink } from '../components/release';
import { Card, CardHeader, EmptyState, ErrorState, Mono, Spinner, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';

export function GateHistory({ agent, number }: { agent: Agent; number: number }) {
  const gates = useVersionGates(agent.project, agent.slug, number);
  return (
    <Card>
      <CardHeader title={t('Gate history of v{0}', number)} />
      {gates.error ? (
        <div className="p-4">
          <ErrorState error={gates.error} />
        </div>
      ) : gates.isPending ? (
        <Spinner />
      ) : gates.data.length === 0 ? (
        <EmptyState title={t('No gate runs for this version.')} />
      ) : (
        <Table pills>
          <thead>
            <tr>
              <Th>{t('Run')}</Th>
              <Th>{t('vs baseline')}</Th>
              <Th>{t('Suite')}</Th>
              <Th>{t('Started by')}</Th>
            </tr>
          </thead>
          <tbody>
            {gates.data.map((gate) => (
              <tr key={gate.id}>
                <Td>
                  <GateLink gate={gate} />
                </Td>
                <Td>{gate.baseline ? <Mono>{gate.baseline}</Mono> : <span className="text-ink-muted">{t('none')}</span>}</Td>
                <Td>{gate.suite}</Td>
                <Td>{gate.created_by ?? t('schedule')}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
