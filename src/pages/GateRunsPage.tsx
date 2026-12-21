import { Link, useSearchParams } from 'react-router';
import { useRecentGates } from '../api/queries';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatAgo, suiteName } from '../lib/format';
import { cn } from '../lib/utils';
import { NightlyChecks } from './NightlyChecks';

type Tab = 'runs' | 'nightly';

const TABS: { id: Tab; label: string }[] = [
  { id: 'runs', label: 'Gate runs' },
  { id: 'nightly', label: 'Nightly' },
];

export function GateRunsPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'nightly' ? 'nightly' : 'runs';
  return (
    <Page>
      <PageHeader
        title="Gate runs"
        description="The newest release gates of your teams. A gate runs a suite against a version and compares it with production."
      />
      <div role="tablist" aria-label="Gate views" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setParams(item.id === 'runs' ? {} : { tab: item.id })}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm',
              tab === item.id ? 'border-primary-400 text-ink' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'nightly' ? <NightlyChecks /> : <RecentGates />}
    </Page>
  );
}

function RecentGates() {
  const gates = useRecentGates(100);
  return (
    <>
      {gates.error ? (
        <ErrorState error={gates.error} />
      ) : gates.isPending ? (
        <Spinner />
      ) : gates.data.length === 0 ? (
        <Card>
          <EmptyState title="No gate runs yet.">Start a gate from the page of an agent version, from CI or with the evenbeam CLI.</EmptyState>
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
    </>
  );
}
