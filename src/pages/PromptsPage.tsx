import { Plus, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePrompt, usePrompts, usePromptsInUse, useSavePrompt } from '../api/queries';
import type { PromptDetail } from '../api/types';
import { useCanWrite } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { PromptDiffCard } from './PromptDiffCard';
import {
  BUTTON_BASE,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Eyebrow,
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
import { t } from '../i18n';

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
        title={t('Prompts')}
        description={t('Versioned templates. A version shows the agent versions that use it. The Prompt lab saves here.')}
        actions={
          canWrite && (
            <a href="#new-prompt" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
              {t('New prompt')}
            </a>
          )
        }
      />
      {prompts.error ? (
        <ErrorState error={prompts.error} />
      ) : prompts.isPending ? (
        <Spinner />
      ) : (
        <>
          {prompts.data.length === 0 ? (
            <Card>
              <EmptyState title={t('No saved prompts yet.')}>{t('Write one below, or save a prompt from the Prompt lab.')}</EmptyState>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <ul aria-label={t('Saved prompts')} className="flex flex-col gap-2.5">
                {prompts.data.map((prompt) => (
                  <li key={prompt.id}>
                    <button
                      type="button"
                      onClick={() => setParams({ id: String(prompt.id) })}
                      aria-pressed={prompt.id === selectedId}
                      className={cn(
                        'eb-enter flex w-full flex-col gap-1.5 rounded-xl border bg-surface px-4 py-3.5 text-left backdrop-blur-sm transition hover:-translate-y-0.5',
                        prompt.id === selectedId ? 'border-primary-500' : 'border-line hover:border-line-strong',
                      )}
                    >
                      <Mono className="text-sm font-semibold text-strong">{prompt.name}</Mono>
                      <span className="text-xs text-ink-muted">
                        {prompt.versions} {t('version')}{prompt.versions === 1 ? '' : 's'}
                        {prompt.latest.variables.length > 0 && ` · ${prompt.latest.variables.map((name) => `{${name}}`).join(' ')}`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {detail.data && <PromptPanel key={detail.data.id} prompt={detail.data} />}
            </div>
          )}
          {detail.data && canWrite && <PromptEditor key={`edit-${detail.data.id}`} prompt={detail.data} />}
          {detail.data && (
            <div id="diff" className="scroll-mt-24">
              <PromptDiffCard key={detail.data.id} prompt={detail.data} />
            </div>
          )}
          {canWrite && (
            <div id="new-prompt" className="scroll-mt-24">
              <NewPrompt onSaved={(id) => setParams({ id: String(id) })} />
            </div>
          )}
          <InUse />
        </>
      )}
    </Page>
  );
}

/** A {field} of the template in amber, the rest as text. */
function Template({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\{[A-Za-z_][A-Za-z0-9_]*\})/).map((part, index) =>
        /^\{[A-Za-z_][A-Za-z0-9_]*\}$/.test(part) ? (
          <span key={index} className="text-primary-500">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** One prompt: its versions, the text of the chosen one and who uses it (canvas: Prompts). */
function PromptPanel({ prompt }: { prompt: PromptDetail }) {
  const [number, setNumber] = useState(prompt.latest.number);
  const version = prompt.history.find((item) => item.number === number) ?? prompt.latest;
  const ordered = [...prompt.history].sort((a, b) => a.number - b.number);
  return (
    <Card className="flex flex-col gap-3.5 p-5 lg:col-span-2">
      <div className="flex flex-wrap items-center gap-2.5">
        <Mono className="text-lg font-semibold text-strong">{prompt.name}</Mono>
        <div role="tablist" aria-label={t('Versions')} className="flex gap-1 rounded-lg bg-well p-[3px]">
          {ordered.map((item) => (
            <button
              key={item.number}
              type="button"
              role="tab"
              aria-selected={item.number === version.number}
              onClick={() => setNumber(item.number)}
              className={cn('rounded-md px-2.5 py-1 text-xs transition-colors', item.number === version.number ? 'bg-chip font-semibold text-chip-ink' : 'text-ink-muted hover:text-ink')}
            >
              v{item.number}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {ordered.length > 1 && (
          <a href="#diff" className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-[34px]', BUTTON_VARIANTS.secondary)}>
            {t('Compare versions')}
          </a>
        )}
        <Link to="/labs/prompt" className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-[34px]', BUTTON_VARIANTS.secondary)}>
          {t('Try in Prompt lab')}
        </Link>
      </div>
      <p className="text-xs text-ink-muted">
        v{version.number}
        {version.note && <span> · {version.note}</span>} · {formatDate(version.created_at)}
        {version.created_by ? ` · ${version.created_by}` : ''}
      </p>
      <pre className="m-0 rounded-[10px] bg-well p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink">
        {version.system && (
          <>
            <span className="text-ink-muted">system: </span>
            {version.system}
            {'\n\n'}
          </>
        )}
        <Template text={version.template} />
      </pre>
      <div className="flex flex-col gap-2">
        <Eyebrow>{t('Used by')}</Eyebrow>
        <div className="flex flex-wrap gap-2">
          {version.used_by?.length ? (
            version.used_by.map((ref) => {
              const [project, rest] = ref.split('/');
              const [agent, n] = rest.split('@v');
              return (
                <Link key={ref} to={`/agents/${project}/${agent}?v=${n}`} className="rounded-[10px] bg-well px-3 py-2 font-mono text-[13px] text-ink transition-colors hover:text-link">
                  {ref}
                </Link>
              );
            })
          ) : (
            <span className="rounded-[10px] bg-well px-3 py-2 text-[13px] text-ink-muted">{t('no agent version')}</span>
          )}
          <span className="rounded-[10px] bg-well px-3 py-2 text-[13px] text-ink-muted">
            {t('hash')} {version.content_hash.slice(0, 8)} · {version.created_by ?? t('unknown')}
          </span>
        </div>
      </div>
    </Card>
  );
}

/** Save an edit of the latest text as a new version. */
function PromptEditor({ prompt }: { prompt: PromptDetail }) {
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
          toast(version.created ? t('{0} v{1} saved.', prompt.name, version.number) : t('Same text as v{0}: no new version.', version.number), 'success');
          setNote('');
        },
      },
    );
  };
  return (
    <Card>
      <CardHeader title={t('New version of {0}', prompt.name)} />
      <form onSubmit={submit} className="grid gap-3 px-5 pb-5 lg:grid-cols-2">
        <TextAreaField label={t('System prompt')} rows={3} value={system} onChange={(event) => setSystem(event.target.value)} />
        <TextAreaField label={t('Template')} rows={3} value={template} onChange={(event) => setTemplate(event.target.value)} />
        <TextField label={t('Note')} value={note} onChange={(event) => setNote(event.target.value)} hint={t('What changed and why.')} />
        <div className="flex items-end gap-3">
          {save.error && <ErrorState error={save.error} />}
          <Button type="submit" busy={save.isPending} disabled={!template.trim()}>
            <Save aria-hidden className="size-4" /> {t('Save version')}
          </Button>
        </div>
      </form>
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
          toast(t('{0} v{1} saved.', name, version.number), 'success');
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
      <CardHeader title={t('New prompt')} actions={<WritesTo />} />
      <form onSubmit={submit} className="space-y-3 p-4">
        <TextField
          label={t('Name')}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          hint={t('Lower case, digits, dot, dash or underscore, e.g. refund-answer.')}
        />
        <TextAreaField label={t('System prompt')} rows={3} value={system} onChange={(event) => setSystem(event.target.value)} />
        <TextAreaField label={t('Template')} rows={2} value={template} onChange={(event) => setTemplate(event.target.value)} hint={t('{field} takes a dataset field.')} />
        {save.error && <ErrorState error={save.error} />}
        <Button type="submit" variant="primary" busy={save.isPending} disabled={!name.trim() || !template.trim()}>
          <Plus aria-hidden className="size-4" /> {t('Save prompt')}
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
      <CardHeader title={t('In agent versions')} />
      <Table>
        <thead>
          <tr>
            <Th>{t('Prompt')}</Th>
            <Th>{t('Team')}</Th>
            <Th>{t('Version')}</Th>
            <Th>{t('Used by')}</Th>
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
