import { Link } from 'react-router';
import { useAgents } from '../api/queries';
import { useWritableProjects } from '../projects/ProjectContext';
import { Card, EmptyState, ErrorState, Mono, PageHeader, Spinner } from '../components/ui';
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
        <ul aria-label="Agents" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => (
            <li key={`${agent.project}/${agent.slug}`}>
              <Link
                to={`/agents/${agent.project}/${agent.slug}`}
                className="group eb-enter flex h-full flex-col gap-3 rounded-[14px] border border-line bg-surface px-5 py-[18px] backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg"
              >
                <div className="flex items-start gap-3">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-well text-[13px] font-bold text-strong uppercase">
                    {agent.slug.slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Mono className="block truncate text-[15px] font-semibold text-strong group-hover:text-link">
                      {agent.project}/{agent.slug}
                    </Mono>
                    <p className="text-xs text-ink-muted">{agent.type}</p>
                  </div>
                </div>
                {agent.description && <p className="line-clamp-2 text-sm text-ink-soft">{agent.description}</p>}
                <dl className="mt-auto grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                  <div>
                    <dt className="text-ink-muted">Production</dt>
                    <dd className="mt-0.5">{agent.production ? <Mono className="text-ink">v{agent.production}</Mono> : <span className="text-ink-muted">none</span>}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Latest</dt>
                    <dd className="mt-0.5">{agent.latest ? <Mono className="text-ink">v{agent.latest}</Mono> : <span className="text-ink-muted">none</span>}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Owner</dt>
                    <dd className="mt-0.5 text-ink-soft">{agent.owner ?? <span className="text-ink-muted">none</span>}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">On call</dt>
                    <dd className="mt-0.5 text-ink-soft">{agent.on_call || <span className="text-ink-muted">none</span>}</dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
