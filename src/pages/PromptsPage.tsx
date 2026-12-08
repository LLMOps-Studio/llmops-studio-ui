import { Link } from 'react-router';
import { usePrompts } from '../api/queries';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';

export function PromptsPage() {
  const prompts = usePrompts();
  return (
    <Page>
      <PageHeader
        title="Prompts"
        description="The prompts of your agent versions, with their variables and the versions that use them."
        actions={
          <Link to="/labs/prompt" className="inline-flex h-9 items-center rounded-lg border border-line-strong px-4 text-sm text-ink hover:bg-raised">
            Open in Prompt lab
          </Link>
        }
      />
      {prompts.error ? (
        <ErrorState error={prompts.error} />
      ) : prompts.isPending ? (
        <Spinner />
      ) : prompts.data.length === 0 ? (
        <Card>
          <EmptyState title="No prompts yet.">
            A prompt comes with an agent version. Next step: <Link to="/agents" className="text-primary-300 hover:underline">push a version</Link> of an agent.
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Prompts" />
            <Table>
              <thead>
                <tr>
                  <Th>Prompt</Th>
                  <Th>Team</Th>
                  <Th>Version</Th>
                  <Th>Variables</Th>
                  <Th>Used by</Th>
                  <Th>Created</Th>
                </tr>
              </thead>
              <tbody>
                {prompts.data.map((prompt) => (
                  <tr key={`${prompt.team}-${prompt.name}-${prompt.version}-${prompt.used_by[0]}`}>
                    <Td>
                      <Mono>{prompt.name}</Mono>
                    </Td>
                    <Td>{prompt.team}</Td>
                    <Td>v{prompt.version}</Td>
                    <Td>
                      <Mono className="text-xs">{prompt.variables.join(', ') || '—'}</Mono>
                    </Td>
                    <Td className="text-xs">{prompt.used_by.join(', ')}</Td>
                    <Td className="text-xs text-ink-muted">{formatDate(prompt.created_at)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card>
            <CardHeader title="Text" />
            <div className="divide-y divide-line">
              {prompts.data.map((prompt) => (
                <details key={`${prompt.team}-${prompt.name}-${prompt.version}-${prompt.used_by[0]}`} className="px-4 py-3">
                  <summary className="cursor-pointer text-sm text-ink">
                    {prompt.team}/{prompt.name} v{prompt.version}
                  </summary>
                  {prompt.system && <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-ink-soft">system: {prompt.system}</pre>}
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-ink-soft">template: {prompt.template}</pre>
                </details>
              ))}
            </div>
          </Card>
          <Card className="p-4 text-sm text-ink-soft">
            <h2 className="mb-2 font-semibold text-ink">Rules</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>A version never changes. A changed prompt makes a new agent version with a new hash.</li>
              <li>A changed text under the same prompt name and version shows here as a second row. Raise the prompt version instead.</li>
              <li>Test a prompt in the Prompt lab before you put it into an agent version.</li>
            </ul>
          </Card>
        </div>
      )}
    </Page>
  );
}
