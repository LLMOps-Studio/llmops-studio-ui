import { Link } from 'react-router';
import { useRecentGates } from '../api/queries';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatAgo, suiteName } from '../lib/format';

export function GateRunsPage() {
  const gates = useRecentGates(100);
  return (
    <Page>
      <PageHeader
        title="Gate runs"
        description="The newest release gates of your teams. A gate runs a suite against a version and compares it with production."
      />
      {gates.error ? (
        <ErrorState error={gates.error} />
      ) : gates.isPending ? (
        <Spinner />
      ) : gates.data.length === 0 ? (
        <Card>
          <EmptyState title="No gate runs yet.">Start a gate from the page of an agent version, from CI or with the llmops CLI.</EmptyState>
        </Card>
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Run</Th>
                <Th>Version</Th>
                <Th>vs baseline</Th>
                <Th>Suite</Th>
                <Th>Started by</Th>
                <Th>Started</Th>
                <Th>Verdict</Th>
              </tr>
            </thead>
            <tbody>
              {gates.data.map((gate) => (
                <tr key={gate.id} className="hover:bg-raised/50">
                  <Td>
                    <Link to={`/gates/${gate.id}`} className="text-ink hover:text-primary-300">
                      <Mono>#{gate.id}</Mono>
                    </Link>
                  </Td>
                  <Td>
                    <Mono>{gate.version}</Mono>
                  </Td>
                  <Td>{gate.baseline ? <Mono>{gate.baseline}</Mono> : <span className="text-ink-muted">none</span>}</Td>
                  <Td>
                    <Link to={`/suites?name=${suiteName(gate.suite)}`} className="hover:text-primary-300">
                      {gate.suite}
                    </Link>
                  </Td>
                  <Td>{gate.created_by ?? <span className="text-ink-muted">schedule</span>}</Td>
                  <Td>{formatAgo(gate.created_at)}</Td>
                  <Td>
                    <VerdictBadge verdict={gate.verdict} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </Page>
  );
}
