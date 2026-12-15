import { Link } from 'react-router';
import { useAllAgents, useTeams } from '../api/queries';
import { useAccess } from '../auth/session';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { RegisterAgent } from './AgentForms';

export function AgentsPage() {
  const teams = useTeams();
  const { agents, isPending, error } = useAllAgents(teams.data ?? []);
  const access = useAccess();
  const writable = (teams.data ?? []).filter((team) => access?.can('agent.create', team.slug));

  return (
    <Page>
      <PageHeader title="Agents" description="Every agent of your teams, with its production and latest version." />
      {writable.length > 0 && <RegisterAgent teams={writable} />}
      {teams.error || error ? (
        <ErrorState error={teams.error ?? error} />
      ) : teams.isPending || isPending ? (
        <Spinner />
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState title="No agents yet.">
            {writable.length ? 'Next step: register an agent with the form above.' : 'Ask a lead of your team to register an agent, or an admin to add you to a team.'}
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
                <tr key={`${agent.team}/${agent.slug}`} className="hover:bg-raised/50">
                  <Td>
                    <Link to={`/agents/${agent.team}/${agent.slug}`} className="text-ink hover:text-primary-300">
                      <Mono>
                        {agent.team}/{agent.slug}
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
