import { TokensLeft } from '../projects/TokensLeft';
import { useState } from 'react';
import { Link } from 'react-router';
import { ModelPlace } from '../agent/ModelPlace';
import { askModel, useOllama, useSetOllama } from '../api/platform';
import { useModels } from '../api/queries';
import type { OllamaReport, TrialAnswer } from '../api/types';
import { useAccess } from '../auth/session';
import {
  BUTTON_BASE,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Mono,
  PageHeader,
  SelectField,
  Spinner,
  StateBar,
  TextAreaField,
  TextField,
} from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { useWritableProjects } from '../projects/ProjectContext';

const MOST = 4;
// An example to start with; the user writes over it.
const EXAMPLE = 'A customer cancels on day 10 after 200 API calls. Do they get the money back?';
const EXAMPLE_SYSTEM = 'You answer for a shop. Refund: at most 14 days and at most 500 calls. Answer in one or two sentences.';

type Result = TrialAnswer | { model: string; error: string };

/** One question to up to four models, one after the other: which one is good for this chat? (canvas: Try) */
export function TryModelsPage() {
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const projects = useWritableProjects('run.create');
  const [chosenProject, setProject] = useState('');
  const project = projects.some((item) => item.slug === chosenProject) ? chosenProject : (projects[0]?.slug ?? '');
  const models = useModels(project || undefined);
  const [question, setQuestion] = useState(EXAMPLE);
  const [system, setSystem] = useState(EXAMPLE_SYSTEM);
  const [picked, setPicked] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [best, setBest] = useState<string | null>(null);
  const [wins, setWins] = useState<Record<string, number>>({});
  const [asked, setAsked] = useState(0);
  const names = models.data?.models ?? [];
  const chosen = picked.filter((name) => names.includes(name));
  const answered = chosen.length > 0 && chosen.every((name) => results[name]) && asking === null;

  const change = (update: () => void) => {
    update();
    setResults({});
    setBest(null);
  };
  const ask = async () => {
    setResults({});
    setBest(null);
    for (const model of chosen) {
      setAsking(model);
      const result: Result = await askModel(project, { model, question: question.trim(), system: system.trim(), temperature: 0, max_tokens: 1024 }).catch((error: Error) => ({
        model,
        error: error.message,
      }));
      setResults((now) => ({ ...now, [model]: result }));
    }
    setAsking(null);
    setAsked((count) => count + 1);
  };
  const choose = (model: string) => {
    setBest(model);
    setWins((now) => ({ ...now, [model]: (now[model] ?? 0) + 1 }));
  };
  const ready = chosen.length > 0 && question.trim() !== '' && project !== '' && asking === null;
  return (
    <Page>
      <PageHeader crumb={`${project || t('Build')} / ${t('Build')}`} title={t('Try models')} />
      {admin && <OllamaBar />}
      <StateBar
        label={t('State')}
        state={asking ? t('ASKING') : answered ? t('ANSWERED') : t('READY')}
        tone={asking ? 'wait' : answered ? 'good' : 'none'}
        line={
          asking
            ? t('{0} models, one after the other, so that the times are fair', chosen.length)
            : answered
              ? best
                ? t('you like {0}. Ask one more question, or keep it.', best)
                : t('Which answer is the best?')
              : chosen.length > 0
                ? t('{0} models will answer', chosen.length)
                : t('choose one model or more')
        }
      >
        <TokensLeft project={project} />
        <Button variant={answered && best ? 'secondary' : 'primary'} disabled={!ready} busy={asking !== null} onClick={() => void ask()}>
          {answered ? t('Ask again') : t('Ask')}
        </Button>
        {best && (
          <Link
            to={`/agents?model=${encodeURIComponent(best)}${system.trim() ? `&system=${encodeURIComponent(system.trim())}` : ''}`}
            className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}
          >
            {t('Make an agent with it')}
          </Link>
        )}
      </StateBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHeader title={t('Your question')} />
            <div className="grid gap-4 border-t border-line p-[18px]">
              <TextAreaField label={t('Question')} rows={3} value={question} maxLength={20000} onChange={(event) => change(() => setQuestion(event.target.value))} className="font-sans text-sm" />
              <TextAreaField
                label={t('Instructions for the model (optional)')}
                rows={2}
                value={system}
                maxLength={20000}
                onChange={(event) => change(() => setSystem(event.target.value))}
                className="min-h-16 font-sans text-sm"
              />
            </div>
          </Card>
          {chosen.map((model) => (
            <Answer key={model} model={model} result={results[model]} asking={asking === model} best={best} onBest={answered ? () => choose(model) : undefined} />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader title={t('Models')} note={t('up to {0}', MOST)} />
            {projects.length > 1 && (
              <div className="border-t border-line px-[18px] py-3">
                <SelectField label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)} hint={t('Its daily limit and its providers count.')}>
                  {projects.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}
            {models.error ? (
              <ErrorState error={models.error} />
            ) : models.isPending ? (
              <Spinner />
            ) : names.length === 0 ? (
              <EmptyState title={t('No model answers.')}>{t('Connect an Ollama or a provider first.')}</EmptyState>
            ) : (
              <ul className="max-h-[520px] overflow-y-auto">
                {names.map((name) => {
                  const on = chosen.includes(name);
                  return (
                    <li key={name} className={cn('flex min-h-[52px] items-center gap-2 border-t border-line px-[18px] py-2', on && 'bg-amber-soft/45')}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold break-words text-strong">{name}</span>
                        <ModelPlace place={models.data.details?.find((item) => item.name === name)} />
                      </span>
                      <Button
                        size="sm"
                        aria-pressed={on}
                        disabled={asking !== null || (!on && chosen.length >= MOST)}
                        aria-label={on ? t('Leave out {0}', name) : t('Choose {0}', name)}
                        onClick={() => change(() => setPicked(on ? chosen.filter((item) => item !== name) : [...chosen, name]))}
                      >
                        {on ? t('Chosen') : t('Choose')}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          {asked > 0 && (
            <Card>
              <CardHeader title={t('Your choices')} note={t('{0} questions', asked)} />
              <ul className="border-t border-line px-[18px] py-2 text-[13px]">
                {Object.entries(wins)
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, count]) => (
                    <li key={name} className="flex min-h-8 items-center justify-between gap-3">
                      <span className="min-w-0 break-words text-strong">{name}</span>
                      <Mono>{count}</Mono>
                    </li>
                  ))}
              </ul>
              <p className="px-[18px] pb-4 text-xs text-ink-muted">{t('Good for a first choice. A gate with 30 rows or more proves it.')}</p>
            </Card>
          )}
        </div>
      </div>
    </Page>
  );
}

function Answer({ model, result, asking, best, onBest }: { model: string; result: Result | undefined; asking: boolean; best: string | null; onBest?: () => void }) {
  const failed = result && 'error' in result;
  return (
    <Card aria-label={model} className={cn(best === model && 'border-primary-500')}>
      <CardHeader
        title={model}
        note={result && !failed ? [formatSeconds(result.latency_s), result.tokens_per_s && t('{0} tok/s', Math.round(result.tokens_per_s))].filter(Boolean).join(' · ') : undefined}
        actions={
          onBest &&
          result &&
          !failed && (
            <Button size="sm" variant={best === model ? 'primary' : 'secondary'} disabled={best !== null} onClick={onBest}>
              {best === model ? t('✓ Best') : t('This is the best')}
            </Button>
          )
        }
      />
      {asking ? (
        <Spinner />
      ) : failed ? (
        <p role="alert" className="border-t border-line px-[18px] py-3 text-[13px] text-fail">
          {result.error}
        </p>
      ) : (
        <p className={cn('border-t border-line px-[18px] py-3 text-sm break-words whitespace-pre-wrap', result ? 'text-ink' : 'text-ink-muted')}>
          {result ? result.output || t('(an empty answer)') : t('waits for the question')}
        </p>
      )}
    </Card>
  );
}

/** An Ollama that the user already has: use it with one click, nothing to restart. */
function OllamaBar() {
  const ollama = useOllama();
  const [other, setOther] = useState(false);
  if (!ollama.data) return null;
  const mine = ollama.data.found.find((server) => server.url !== ollama.data.url);
  if (ollama.data.changed && ollama.data.connected && !other) return null;
  if (!mine && ollama.data.connected && !other) return null;
  return <OllamaConnect report={ollama.data} found={mine} other={other} onOther={setOther} onLook={() => void ollama.refetch()} />;
}

function OllamaConnect({
  report,
  found,
  other,
  onOther,
  onLook,
}: {
  report: OllamaReport;
  found: OllamaReport['found'][number] | undefined;
  other: boolean;
  onOther: (other: boolean) => void;
  onLook: () => void;
}) {
  const use = useSetOllama();
  const [url, setUrl] = useState('');
  const put = (address: string) => use.mutate(address, { onSuccess: () => onOther(false) });
  if (other)
    return (
      <Card aria-label={t('Other address')} className="p-[18px]">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <TextField label={t('Address of the Ollama')} value={url} placeholder="http://192.168.1.20:11434" onChange={(event) => setUrl(event.target.value)} error={use.error?.message} />
          </div>
          <Button onClick={() => onOther(false)}>{t('Back')}</Button>
          <Button variant="primary" busy={use.isPending} disabled={!url.trim()} onClick={() => put(url.trim())}>
            {t('Test and use it')}
          </Button>
        </div>
      </Card>
    );
  if (found)
    return (
      <StateBar
        label="Ollama"
        state={t('OLLAMA FOUND')}
        tone="wait"
        line={
          use.error
            ? use.error.message
            : found.this_computer
              ? t('on this computer, {0} models. Nothing to install, nothing to restart.', found.models.length)
              : t('{0}, {1} models. Nothing to install, nothing to restart.', found.url, found.models.length)
        }
      >
        <Button onClick={() => onOther(true)}>{t('Other address')}</Button>
        <Button variant="primary" busy={use.isPending} onClick={() => put(found.url)}>
          {t('Use it')}
        </Button>
      </StateBar>
    );
  return (
    <StateBar label="Ollama" state={t('NO OLLAMA')} tone="bad" line={t('{0} does not answer. Start Ollama. On Linux it must also listen outside: OLLAMA_HOST=0.0.0.0', report.url)}>
      <Button onClick={() => onOther(true)}>{t('Other address')}</Button>
      <Button variant="primary" onClick={onLook}>
        {t('Look again')}
      </Button>
    </StateBar>
  );
}
