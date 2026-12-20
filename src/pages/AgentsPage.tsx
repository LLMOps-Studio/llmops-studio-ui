import { Link } from 'react-router';
import { useAgents } from '../api/queries';
import { useWritableProjects } from '../projects/ProjectContext';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { RegisterAgent } from './AgentForms';

export function AgentsPage() {
  const { data: agents = [], isPending, error } = useAgents();
  const writable = useWritableProjects('agent.create');

  return (
    <Page>
      <PageHeader title="Agents" description="The agents of the selected project, with their production and latest version." />
      {writable.length > 0 && <RegisterAgent key={writable[0].slug} projects={writable} />}
      {error ? (
        <ErrorState error={error} />
      ) : isPending ? (
        <Spinner />
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState title="No agents yet.">
            {writable.length ? 'Next step: register an agent with the form above.' : 'Ask a lead of the team to register an agent.'}
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Agent</Th>
                <Th>Type</Th>
                <Th>Production</Th>
                <Th>Latest</Th>
                <Th>Owner</Th>
                <Th>On call</Th>
              </tr>
            </thead>
            <tbody>
              {agents.map((agent) => (
                <tr key={`${agent.project}/${agent.slug}`} className="hover:bg-raised/50">
                  <Td>
                    <Link to={`/agents/${agent.project}/${agent.slug}`} className="text-ink hover:text-primary-300">
                      <Mono>
                        {agent.project}/{agent.slug}
                      </Mono>
                    </Link>
                    {agent.description && <p className="mt-0.5 text-xs text-ink-muted">{agent.description}</p>}
                  </Td>
                  <Td>{agent.type}</Td>
                  <Td>{agent.production ? <Mono>v{agent.production}</Mono> : <span className="text-ink-muted">none</span>}</Td>
                  <Td>{agent.latest ? <Mono>v{agent.latest}</Mono> : <span className="text-ink-muted">none</span>}</Td>
                  <Td>{agent.owner ?? <span className="text-ink-muted">none</span>}</Td>
                  <Td>{agent.on_call || <span className="text-ink-muted">none</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </Page>
  );
}
