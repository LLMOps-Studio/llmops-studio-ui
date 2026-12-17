import { useRunQueue } from '../api/queries';
import { Card, CardHeader, Mono, Table, Td, Th } from '../components/ui';
import { formatAgo } from '../lib/format';

/**
 * Runs that wait for a free place. The studio runs a few at a time, and
 * the project with the fewest running runs goes first: so place 1 starts
 * next, and a later run of a quiet project can pass an earlier one.
 */
export function RunQueueCard() {
  const queue = useRunQueue();
  if (!queue.data || queue.data.length === 0) return null;
  return (
    <Card className="mb-6">
      <CardHeader title={`Queue · ${queue.data.length} waiting`} actions={<p className="text-xs text-ink-muted">Each project gets its turn.</p>} />
      <Table>
        <thead>
          <tr>
            <Th>Place</Th>
            <Th>Run</Th>
            <Th>Project</Th>
            <Th>Workflow</Th>
            <Th>Waiting since</Th>
          </tr>
        </thead>
        <tbody>
          {queue.data.map((run) => (
            <tr key={run.run_id}>
              <Td>{run.position}</Td>
              <Td>
                <Mono>{run.run_id.slice(0, 8)}</Mono>
              </Td>
              <Td>{run.project}</Td>
              <Td>
                <Mono>{run.workflow}</Mono>
              </Td>
              <Td>{formatAgo(run.created_at)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
