import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { keys, useAsset, useAssets, usePrompt, usePrompts } from '../api/queries';
import type { Agent, AgentType, Project, PromptVersion, VersionSpec } from '../api/types';
import { Button, Card, CardHeader, ErrorState, SelectField, TextAreaField, TextField, useToast } from '../components/ui';
import { ModelSelect } from '../labs/ModelSelect';
import { t } from '../i18n';

const TYPES: { value: AgentType; label: string }[] = [
  { value: 'chat', label: t('chat · gate suite "chat"') },
  { value: 'extraction', label: t('extraction · gate suite "extraction"') },
  { value: 'rag', label: t('rag · gate suite "rag"') },
  { value: 'code', label: t('code · gate suite "code" (review lab)') },
];

/** Registers an agent in a project where the user may: the selected project first. */
export function RegisterAgent({ projects }: { projects: Project[] }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const [project, setProject] = useState(projects[0]?.slug ?? '');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<AgentType>('chat');
  const [description, setDescription] = useState('');
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/agents', { params: { query: { project } }, body: { slug, type, description, on_call: '' } })).data!,
    onSuccess: (agent) => {
      toast(t('Agent {0}/{1} registered. Next: add a version.', agent.project, agent.slug), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.agents });
      // The Try page sends its model and instructions along for the first version.
      navigate(`/agents/${agent.project}/${agent.slug}${params.has('model') ? `?${params}` : ''}`);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card className="mb-6">
      <CardHeader title={t('Register an agent')} />
      {params.has('model') && <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-soft">{t('Its first version starts with the model {0}.', params.get('model'))}</p>}
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[10rem_12rem_16rem_1fr_auto] xl:items-start">
        <SelectField label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)}>
          {projects.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <TextField label={t('Agent slug')} required pattern="[a-z0-9][a-z0-9-]*" value={slug} onChange={(event) => setSlug(event.target.value)} />
        <SelectField label={t('Type')} value={type} onChange={(event) => setType(event.target.value as AgentType)} hint={t('The type picks the gate suite.')}>
          {TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <TextField label={t('Description')} value={description} onChange={(event) => setDescription(event.target.value)} />
        <div className="xl:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending} disabled={!project}>
            <Plus aria-hidden className="size-4" /> {t('Register')}
          </Button>
        </div>
      </form>
      {create.error && (
        <div className="px-4 pb-4">
          <ErrorState error={create.error} />
        </div>
      )}
    </Card>
  );
}

/** The parts of a spec that a run gives; see the version-spec draft of a run. */
export type SpecDraft = Partial<Omit<VersionSpec, 'prompt'>> & { prompt?: Partial<VersionSpec['prompt']> };

/**
 * Adds a version: a model and a prompt, and for a RAG agent its retrieval
 * settings and corpus. The same spec gives the same version. ``draft`` fills
 * the form, e.g. from a run.
 */
export function NewVersion({ agent, draft, onCreated }: { agent: Agent; draft?: SpecDraft; onCreated: (number: number) => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [model, setModel] = useState(draft?.model ?? '');
  const [name, setName] = useState(draft?.prompt?.name ?? agent.slug);
  const [promptVersion, setPromptVersion] = useState(draft?.prompt?.version ?? '1');
  const [system, setSystem] = useState(draft?.prompt?.system ?? '');
  const [template, setTemplate] = useState(draft?.prompt?.template ?? '{question}');
  const [params] = useState<Record<string, unknown>>(draft?.params ?? { temperature: 0 });
  const [savedId, setSavedId] = useState<number | null>(null);
  // The saved prompt version that filled the fields; kept as prompt_ref while the text is the same.
  const [savedVersion, setSavedVersion] = useState<PromptVersion | null>(null);
  const showRag = agent.type === 'rag' || Boolean(draft?.rag);
  const [chunkSize, setChunkSize] = useState(String(draft?.rag?.chunk_size ?? 300));
  const [chunkOverlap, setChunkOverlap] = useState(String(draft?.rag?.chunk_overlap ?? 30));
  const [topK, setTopK] = useState(String(draft?.rag?.top_k ?? 2));
  const [corpusRef, setCorpusRef] = useState(draft?.corpus_ref ?? '');
  const [judge, setJudge] = useState(draft?.judge ?? '');
  // A version may refer only to prompts and corpora of the agent's project.
  const saved = usePrompts(agent.project);
  const savedDetail = usePrompt(savedId);
  const fillFrom = (version: PromptVersion, promptName: string) => {
    setName(promptName);
    setPromptVersion(String(version.number));
    setSystem(version.system);
    setTemplate(version.template);
    setSavedVersion(version);
  };
  const pickPrompt = (value: string) => {
    const prompt = saved.data?.find((item) => String(item.id) === value);
    setSavedId(prompt ? prompt.id : null);
    if (prompt) fillFrom(prompt.latest, prompt.name);
    else setSavedVersion(null);
  };
  const pickVersion = (value: string) => {
    const version = savedDetail.data?.history.find((item) => String(item.number) === value);
    if (version && savedDetail.data) fillFrom(version, savedDetail.data.name);
  };
  const promptRef = savedVersion && savedVersion.system === system && savedVersion.template === template ? savedVersion.id : null;
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/agents/{agent}/versions', {
          params: { path: { agent: agent.slug }, query: { project: agent.project } },
          body: {
            model,
            prompt: { name, version: promptVersion, system, template },
            params,
            tools: draft?.tools ?? [],
            prompt_ref: promptRef,
            rag: showRag ? { chunk_size: Number(chunkSize), chunk_overlap: Number(chunkOverlap), top_k: Number(topK), embedder: 'chroma-default' } : null,
            corpus_ref: showRag && corpusRef ? corpusRef : null,
            judge: judge || null,
          },
        })
      ).data!,
    onSuccess: (version) => {
      toast(version.created ? t('{0} created.', version.ref) : t('Same spec as {0}: no new version.', version.ref), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.versions(agent.project, agent.slug) });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
      onCreated(version.number);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <CardHeader title={t('New version')} />
      <form onSubmit={submit} className="space-y-4 p-4">
        {Boolean(saved.data?.length) && (
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label={t('Saved prompt')}
              value={savedId ?? ''}
              onChange={(event) => pickPrompt(event.target.value)}
              hint={t('Fills the prompt fields from the Prompts page. The version keeps a link to it while the text is the same.')}
            >
              <option value="">{t('(write the prompt here)')}</option>
              {saved.data?.map((prompt) => (
                <option key={prompt.id} value={prompt.id}>
                  {prompt.name}
                </option>
              ))}
            </SelectField>
            {savedDetail.data && (
              <SelectField label={t('Saved version')} value={promptVersion} onChange={(event) => pickVersion(event.target.value)}>
                {savedDetail.data.history.map((version) => (
                  <option key={version.number} value={version.number}>
                    v{version.number}
                    {version.note ? ` · ${version.note}` : ''}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <ModelSelect value={model} onChange={setModel} />
          <TextField label={t('Prompt name')} required value={name} onChange={(event) => setName(event.target.value)} />
          <TextField label={t('Prompt version')} required value={promptVersion} onChange={(event) => setPromptVersion(event.target.value)} />
        </div>
        <TextAreaField label={t('System prompt')} rows={4} value={system} onChange={(event) => setSystem(event.target.value)} />
        <TextAreaField
          label={t('Template')}
          rows={2}
          value={template}
          onChange={(event) => setTemplate(event.target.value)}
          hint={t('Placeholders take the dataset fields of the suite, e.g. {question} for the chat suite.')}
        />
        {showRag && (
          <fieldset className="space-y-4 rounded-lg border border-line p-4">
            <legend className="px-1 text-xs font-medium text-ink-soft">{t('Retrieval')}</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label={t('Chunk size')} type="number" min={1} value={chunkSize} onChange={(event) => setChunkSize(event.target.value)} />
              <TextField label={t('Chunk overlap')} type="number" min={0} value={chunkOverlap} onChange={(event) => setChunkOverlap(event.target.value)} />
              <TextField label={t('Top k')} type="number" min={1} value={topK} onChange={(event) => setTopK(event.target.value)} hint={t('The RAG lab uses 2.')} />
            </div>
            <CorpusRefSelect project={agent.project} value={corpusRef} onChange={setCorpusRef} />
          </fieldset>
        )}
        <div className="max-w-sm">
          <ModelSelect value={judge} onChange={setJudge} label={t('Judge model (optional)')} />
        </div>
        {create.error && <ErrorState error={create.error} />}
        <Button type="submit" variant="primary" busy={create.isPending} disabled={!model || !template.trim()}>
          <Plus aria-hidden className="size-4" /> {t('Create version')}
        </Button>
      </form>
    </Card>
  );
}

/** A corpus version of the agent's project, by its sha256. */
function CorpusRefSelect({ project, value, onChange }: { project: string; value: string; onChange: (sha: string) => void }) {
  const corpora = useAssets('corpus', project);
  const [id, setId] = useState<number | null>(null);
  const detail = useAsset(id);
  if (!corpora.data?.length) {
    return <p className="text-xs text-ink-muted">{t('No corpus uploaded. Upload one on the Datasets page to link it to the version.')}</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label={t('Corpus')} value={id ?? ''} onChange={(event) => setId(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{value ? t('sha {0}', value.slice(0, 12)) : t('None')}</option>
        {corpora.data.map((asset) => (
          <option key={asset.id} value={asset.id}>
            {asset.name}
          </option>
        ))}
      </SelectField>
      {detail.data && (
        <SelectField label={t('Corpus version')} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{t('Choose…')}</option>
          {detail.data.history.map((version) => (
            <option key={version.number} value={version.sha256}>
              v{version.number} · {version.media_type} · {version.sha256.slice(0, 8)}
            </option>
          ))}
        </SelectField>
      )}
    </div>
  );
}
