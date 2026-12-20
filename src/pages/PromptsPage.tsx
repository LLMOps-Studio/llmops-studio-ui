import { Plus, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePrompt, usePrompts, usePromptsInUse, useSavePrompt } from '../api/queries';
import type { PromptDetail } from '../api/types';
import { useCanWrite } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { PromptDiffCard } from './PromptDiffCard';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Mono,
  PageHeader,
  Spinner,
  Table,
  Td,
  TextAreaField,
  TextField,
  Th,
  useToast,
} from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';

/**
 * The prompt store: one place for the Prompt lab, this page and the
 * version form. A version never changes; an edit saves a new version.
 */
export function PromptsPage() {
  const [params, setParams] = useSearchParams();
  const prompts = usePrompts();
  const selectedId = Number(params.get('id')) || prompts.data?.[0]?.id || null;
  const detail = usePrompt(selectedId);
  const canWrite = useCanWrite('asset.write');

  return (
    <Page>
      <PageHeader
        title="Prompts"
        description="Saved prompts and their versions. The Prompt lab saves here, and the version form of an agent reads from here."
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
      ) : (
        <div className="space-y-6">
          {prompts.data.length === 0 ? (
            <Card>
              <EmptyState title="No saved prompts yet.">Write one below, or save a prompt from the Prompt lab.</EmptyState>
            </Card>
          ) : (
            <Card>
              <CardHeader title="Saved prompts" />
              <Table>
                <thead>
                  <tr>
                    <Th>Prompt</Th>
                    <Th>Versions</Th>
                    <Th>Variables</Th>
                    <Th>Latest</Th>
                  </tr>
                </thead>
                <tbody>
                  {prompts.data.map((prompt) => (
                    <tr
                      key={prompt.id}
                      onClick={() => setParams({ id: String(prompt.id) })}
                      aria-selected={prompt.id === selectedId}
                      className={cn('cursor-pointer hover:bg-raised/50', prompt.id === selectedId && 'bg-raised')}
                    >
                      <Td>
                        <Mono>{prompt.name}</Mono>
                      </Td>
                      <Td>{prompt.versions}</Td>
                      <Td>
                        <Mono className="text-xs">{prompt.latest.variables.join(', ') || '—'}</Mono>
                      </Td>
                      <Td className="text-xs text-ink-muted">{formatDate(prompt.latest.created_at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
          {detail.data && <PromptHistory prompt={detail.data} canWrite={canWrite} />}
          {detail.data && <PromptDiffCard key={detail.data.id} prompt={detail.data} />}
          {canWrite && <NewPrompt onSaved={(id) => setParams({ id: String(id) })} />}
          <InUse />
        </div>
      )}
    </Page>
  );
}

function PromptHistory({ prompt, canWrite }: { prompt: PromptDetail; canWrite: boolean }) {
  const toast = useToast();
  const save = useSavePrompt();
  const [system, setSystem] = useState(prompt.latest.system);
  const [template, setTemplate] = useState(prompt.latest.template);
  const [note, setNote] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: prompt.name, text: { system, template, note } },
      {
        onSuccess: (version) => {
          toast(version.created ? `${prompt.name} v${version.number} saved.` : `Same text as v${version.number}: no new version.`, 'success');
          setNote('');
        },
      },
    );
  };
  return (
    <Card key={prompt.id}>
      <CardHeader title={`${prompt.name} · versions`} />
      <div className="divide-y divide-line">
        {prompt.history.map((version) => (
          <details key={version.number} open={version.number === prompt.latest.number} className="px-4 py-3">
            <summary className="cursor-pointer text-sm text-ink">
              v{version.number}
              {version.note && <span className="text-ink-muted"> · {version.note}</span>}
              <span className="ml-2 text-xs text-ink-muted">
                {formatDate(version.created_at)}
                {version.created_by ? ` · ${version.created_by}` : ''}
              </span>
            </summary>
            {version.system && <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-ink-soft">system: {version.system}</pre>}
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-ink-soft">template: {version.template}</pre>
            <p className="mt-2 text-xs text-ink-muted">Used by: {version.used_by?.length ? version.used_by.join(', ') : 'no agent version'}</p>
          </details>
        ))}
      </div>
      {canWrite && (
        <form onSubmit={submit} className="space-y-3 border-t border-line p-4">
          <h3 className="text-sm font-semibold text-ink">New version</h3>
          <TextAreaField label="System prompt" rows={3} value={system} onChange={(event) => setSystem(event.target.value)} />
          <TextAreaField label="Template" rows={3} value={template} onChange={(event) => setTemplate(event.target.value)} />
          <TextField label="Note" value={note} onChange={(event) => setNote(event.target.value)} hint="What changed and why." />
          {save.error && <ErrorState error={save.error} />}
          <Button type="submit" busy={save.isPending} disabled={!template.trim()}>
            <Save aria-hidden className="size-4" /> Save version
          </Button>
        </form>
      )}
    </Card>
  );
}

function NewPrompt({ onSaved }: { onSaved: (id: number) => void }) {
  const toast = useToast();
  const save = useSavePrompt();
  const prompts = usePrompts();
  const [name, setName] = useState('');
  const [system, setSystem] = useState('');
  const [template, setTemplate] = useState('{question}');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name, text: { system, template } },
      {
        onSuccess: async (version) => {
          toast(`${name} v${version.number} saved.`, 'success');
          const list = await prompts.refetch();
          const saved = list.data?.find((prompt) => prompt.name === name);
          if (saved) onSaved(saved.id);
          setName('');
        },
      },
    );
  };
  return (
    <Card>
      <CardHeader title="New prompt" actions={<WritesTo />} />
      <form onSubmit={submit} className="space-y-3 p-4">
        <TextField
          label="Name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          hint="Lower case, digits, dot, dash or underscore, e.g. refund-answer."
        />
        <TextAreaField label="System prompt" rows={3} value={system} onChange={(event) => setSystem(event.target.value)} />
        <TextAreaField label="Template" rows={2} value={template} onChange={(event) => setTemplate(event.target.value)} hint="{field} takes a dataset field." />
        {save.error && <ErrorState error={save.error} />}
        <Button type="submit" variant="primary" busy={save.isPending} disabled={!name.trim() || !template.trim()}>
          <Plus aria-hidden className="size-4" /> Save prompt
        </Button>
      </form>
    </Card>
  );
}

/** Prompts in the specs of agent versions, also those never saved here. */
function InUse() {
  const inUse = usePromptsInUse();
  if (!inUse.data?.length) return null;
  return (
    <Card>
      <CardHeader title="In agent versions" />
      <Table>
        <thead>
          <tr>
            <Th>Prompt</Th>
            <Th>Team</Th>
            <Th>Version</Th>
            <Th>Used by</Th>
          </tr>
        </thead>
        <tbody>
          {inUse.data.map((prompt) => (
            <tr key={`${prompt.team}-${prompt.name}-${prompt.version}-${prompt.used_by[0]}`}>
              <Td>
                <Mono>{prompt.name}</Mono>
              </Td>
              <Td>{prompt.team}</Td>
              <Td>v{prompt.version}</Td>
              <Td className="text-xs">{prompt.used_by.join(', ')}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
