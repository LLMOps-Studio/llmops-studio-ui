import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { keys, usePrompt, usePrompts } from '../api/queries';
import type { Agent, AgentType, PromptVersion, Team } from '../api/types';
import { Button, Card, CardHeader, ErrorState, SelectField, TextAreaField, TextField, useToast } from '../components/ui';
import { ModelSelect } from '../labs/ModelSelect';

const TYPES: { value: AgentType; label: string }[] = [
  { value: 'chat', label: 'chat · gate suite "chat"' },
  { value: 'extraction', label: 'extraction · gate suite "extraction"' },
  { value: 'rag', label: 'rag · gate suite "rag"' },
];

/** Registers an agent in one of the teams where the user is an engineer or lead. */
export function RegisterAgent({ teams }: { teams: Team[] }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [team, setTeam] = useState(teams[0]?.slug ?? '');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<AgentType>('chat');
  const [description, setDescription] = useState('');
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/teams/{team}/agents', { params: { path: { team } }, body: { slug, type, description, on_call: '' } })).data!,
    onSuccess: (agent) => {
      toast(`Agent ${agent.team}/${agent.slug} registered. Next: add a version.`, 'success');
      void queryClient.invalidateQueries({ queryKey: keys.agents(agent.team) });
      navigate(`/agents/${agent.team}/${agent.slug}`);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card className="mb-6">
      <CardHeader title="Register an agent" />
      <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-[10rem_12rem_16rem_1fr_auto] md:items-start">
        <SelectField label="Team" value={team} onChange={(event) => setTeam(event.target.value)}>
          {teams.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.slug}
            </option>
          ))}
        </SelectField>
        <TextField label="Agent slug" required pattern="[a-z0-9][a-z0-9-]*" value={slug} onChange={(event) => setSlug(event.target.value)} />
        <SelectField label="Type" value={type} onChange={(event) => setType(event.target.value as AgentType)} hint="The type picks the gate suite.">
          {TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
        <div className="md:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending} disabled={!team}>
            <Plus aria-hidden className="size-4" /> Register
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

/** Adds a version: a model and a prompt. The same spec gives the same version. */
export function NewVersion({ agent, onCreated }: { agent: Agent; onCreated: (number: number) => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [model, setModel] = useState('');
  const [name, setName] = useState(agent.slug);
  const [promptVersion, setPromptVersion] = useState('1');
  const [system, setSystem] = useState('');
  const [template, setTemplate] = useState('{question}');
  const [savedId, setSavedId] = useState<number | null>(null);
  const saved = usePrompts();
  const savedDetail = usePrompt(savedId);
  const fillFrom = (version: PromptVersion, promptName: string) => {
    setName(promptName);
    setPromptVersion(String(version.number));
    setSystem(version.system);
    setTemplate(version.template);
  };
  const pickPrompt = (value: string) => {
    const prompt = saved.data?.find((item) => String(item.id) === value);
    setSavedId(prompt ? prompt.id : null);
    if (prompt) fillFrom(prompt.latest, prompt.name);
  };
  const pickVersion = (value: string) => {
    const version = savedDetail.data?.history.find((item) => String(item.number) === value);
    if (version && savedDetail.data) fillFrom(version, savedDetail.data.name);
  };
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/teams/{team}/agents/{agent}/versions', {
          params: { path: { team: agent.team, agent: agent.slug } },
          body: { model, prompt: { name, version: promptVersion, system, template }, params: { temperature: 0 } },
        })
      ).data!,
    onSuccess: (version) => {
      toast(version.created ? `${version.ref} created.` : `Same spec as ${version.ref}: no new version.`, 'success');
      void queryClient.invalidateQueries({ queryKey: keys.versions(agent.team, agent.slug) });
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
      <CardHeader title="New version" />
      <form onSubmit={submit} className="space-y-4 p-4">
        {Boolean(saved.data?.length) && (
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Saved prompt"
              value={savedId ?? ''}
              onChange={(event) => pickPrompt(event.target.value)}
              hint="Fills the prompt fields from the Prompts page."
            >
              <option value="">(write the prompt here)</option>
              {saved.data?.map((prompt) => (
                <option key={prompt.id} value={prompt.id}>
                  {prompt.name}
                </option>
              ))}
            </SelectField>
            {savedDetail.data && (
              <SelectField label="Saved version" value={promptVersion} onChange={(event) => pickVersion(event.target.value)}>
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
          <TextField label="Prompt name" required value={name} onChange={(event) => setName(event.target.value)} />
          <TextField label="Prompt version" required value={promptVersion} onChange={(event) => setPromptVersion(event.target.value)} />
        </div>
        <TextAreaField label="System prompt" rows={4} value={system} onChange={(event) => setSystem(event.target.value)} />
        <TextAreaField
          label="Template"
          rows={2}
          value={template}
          onChange={(event) => setTemplate(event.target.value)}
          hint="Placeholders take the dataset fields of the suite, e.g. {question} for the chat suite."
        />
        {create.error && <ErrorState error={create.error} />}
        <Button type="submit" variant="primary" busy={create.isPending} disabled={!model || !template.trim()}>
          <Plus aria-hidden className="size-4" /> Create version
        </Button>
      </form>
    </Card>
  );
}
