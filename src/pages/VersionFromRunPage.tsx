import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAgents, useVersionSpecDraft } from '../api/queries';
import { useAccess } from '../auth/session';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner } from '../components/ui';
import { Page } from '../layout/AppShell';
import { NewVersion, type SpecDraft } from './AgentForms';

/** "Create a version with these settings": the spec of a run, for an agent. */
export function VersionFromRunPage() {
  const { runId = '' } = useParams();
  const navigate = useNavigate();
  const access = useAccess();
  const draft = useVersionSpecDraft(runId);
  const agents = useAgents();
  const [chosen, setChosen] = useState('');
  const writable = (agents.data ?? []).filter((agent) => access?.canIn('version.create', agent.team ?? null, agent.project));
  const agent = writable.find((item) => `${item.project}/${item.slug}` === chosen);

  return (
    <Page>
      <PageHeader
        title="Create a version from a run"
        description={
          <>
            The model, prompt and retrieval settings of run <Mono>{runId.slice(0, 8)}</Mono> fill the version form. Check them, then create the version.
          </>
        }
      />
      {draft.error ? (
        <ErrorState error={draft.error} />
      ) : draft.isPending || agents.isPending ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          {(draft.data.missing.length > 0 || Object.keys(draft.data.choices).length > 0) && (
            <Card>
              <CardHeader title="Check before you create" />
              <ul className="list-disc space-y-1 py-3 pl-8 pr-4 text-sm text-ink-soft">
                {draft.data.missing.map((part) => (
                  <li key={part}>The run has no {part}: write it in the form.</li>
                ))}
                {Object.entries(draft.data.choices).map(([field, values]) => (
                  <li key={field}>
                    The run tried several values of {field} ({values.join(', ')}): the form has the first. Change it to the one you want.
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {writable.length === 0 ? (
            <Card>
              <EmptyState title="You cannot add versions to an agent.">
                An engineer of a team adds versions.{' '}
                <Link to="/agents" className="text-primary-300">
                  Open Agents
                </Link>
              </EmptyState>
            </Card>
          ) : (
            <div className="max-w-sm">
              <SelectField label="Agent" value={chosen} onChange={(event) => setChosen(event.target.value)}>
                <option value="">Choose an agent…</option>
                {writable.map((item) => (
                  <option key={`${item.project}/${item.slug}`} value={`${item.project}/${item.slug}`}>
                    {item.project}/{item.slug} ({item.type})
                  </option>
                ))}
              </SelectField>
            </div>
          )}
          {agent && (
            <NewVersion
              key={chosen}
              agent={agent}
              draft={draft.data.spec as SpecDraft}
              onCreated={(number) => navigate(`/agents/${agent.project}/${agent.slug}?v=${number}`)}
            />
          )}
        </div>
      )}
    </Page>
  );
}
