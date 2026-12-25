import { TokensLeft } from '../projects/TokensLeft';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { LOW_ENDS } from '../agent/JudgeCard';
import { ModelPlace } from '../agent/ModelPlace';
import { useAgent, useGateSettings, useModels, useSaveGateSettings, useVersions } from '../api/queries';
import { useAskJudge, useJudgeSamples } from '../api/suites';
import type { Agent, GateSettingsView, JudgeOpinion } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, SelectField, Spinner, StateBar, StateChip, Table, Td, TextAreaField, Th, useToast, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';

/** This share of the verdicts must be the same as the person's. */
const ENOUGH = 5 / 6;
const QUESTION = 'Is the answer correct and does it name the reason? Answer yes or no.';

/** Choose a judge model, prove that it says the same as a person, then use it in the gate (canvas: Judge). */
export function JudgePage() {
  const { project = '', agent = '' } = useParams();
  const record = useAgent(project, agent);
  const settings = useGateSettings(project, agent);
  const error = record.error ?? settings.error;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            {project} /{' '}
            <Link to={`/agents/${project}/${agent}`} className="hover:text-ink">
              {agent}
            </Link>{' '}
            /{' '}
            <Link to={`/agents/${project}/${agent}?tab=settings`} className="hover:text-ink">
              {t('Settings')}
            </Link>
          </>
        }
        title={t('Judge')}
      />
      {error ? <ErrorState error={error} /> : record.data && settings.data ? <JudgeForm key={`${project}/${agent}`} agent={record.data} view={settings.data} /> : <Spinner />}
    </Page>
  );
}

function JudgeForm({ agent, view }: { agent: Agent; view: GateSettingsView }) {
  const { settings } = view;
  const now = settings.judge ?? view.suite_judge ?? null;
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const models = useModels(agent.project);
  const samples = useJudgeSamples(agent.project, agent.slug);
  const versions = useVersions(agent.project, agent.slug).data ?? [];
  const save = useSaveGateSettings(agent.project, agent.slug);
  const ask = useAskJudge(agent.project, agent.slug);
  const toast = useToast();
  const [judge, setJudge] = useState(now?.model ?? '');
  const [question, setQuestion] = useState(now?.question ?? QUESTION);
  const [limit, setLimit] = useState(now?.min_ci_lower ?? 0.7);
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const [verdicts, setVerdicts] = useState<Record<string, JudgeOpinion>>({});
  const own = new Set(versions.filter((version) => version.stage !== 'retired').map((version) => version.spec.model));
  const rows = samples.data?.samples ?? [];
  const both = rows.filter((row) => row.item_id in mine && verdicts[row.item_id]);
  const same = both.filter((row) => verdicts[row.item_id].good === mine[row.item_id]).length;
  const all = rows.length > 0 && both.length === rows.length;
  const agrees = all && same / rows.length >= ENOUGH;
  const kept = now !== null && now.model === judge && now.question === question.trim();
  const reset = (change: () => void) => {
    change();
    setMine({});
    setVerdicts({});
  };
  const say = (item: string, good: boolean) => {
    setMine((before) => ({ ...before, [item]: good }));
    if (!verdicts[item])
      ask.mutate(
        { model: judge, question: question.trim(), item_id: item },
        {
          onSuccess: (opinion) => setVerdicts((before) => ({ ...before, [item]: opinion })),
          onError: (error) => {
            toast(error.message, 'error');
            setMine(({ [item]: _, ...rest }) => rest);
          },
        },
      );
  };
  const put = (on: boolean, low = limit) =>
    save.mutate(
      {
        ...settings,
        judge: on ? { model: judge, question: question.trim(), min_ci_lower: low } : null,
        judge_agreement: !on ? null : all ? { same, total: rows.length } : (settings.judge_agreement ?? null),
      },
      { onSuccess: () => toast(t('Gate settings saved. The next gate uses them.'), 'success'), onError: (error) => toast(error.message, 'error') },
    );
  const [state, tone, line]: [string, StateTone, string] = !judge
    ? [t('NO JUDGE'), 'none', t('The gate compares words only. A judge reads free text and says if the answer is good.')]
    : kept
      ? [t('IN THE GATE'), 'good', t('{0} judges each answer from the next gate on', judge)]
      : !all
        ? [
            t('NOT PROVEN'),
            'wait',
            rows.length > 0 ? t('Judge {0} more answers yourself. The verdict of {1} shows after yours.', rows.length - both.length, judge) : t('It needs the answers of a gate first.'),
          ]
        : agrees
          ? [t('AGREES'), 'good', t('{0} of {1} the same as you', same, rows.length)]
          : [t('DISAGREES'), 'bad', t('{0} of {1} the same as you. Make the question clearer or choose another judge.', same, rows.length)];
  return (
    <>
      <StateBar label={t('State')} state={state} tone={tone} line={line}>
        <TokensLeft project={agent.project} />
        {kept && settings.judge && canEdit && (
          <Button busy={save.isPending} onClick={() => put(false)}>
            {t('Take it out')}
          </Button>
        )}
        {!kept && all && !agrees && <Button onClick={() => reset(() => undefined)}>{t('Judge again')}</Button>}
        {!kept && agrees && canEdit && (
          <Button variant="primary" busy={save.isPending} onClick={() => put(true)}>
            {t('Use it in the gate')}
          </Button>
        )}
      </StateBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader title={t('Which model judges')} />
            {models.isPending ? (
              <Spinner />
            ) : (
              <ul className="max-h-80 overflow-y-auto">
                {(models.data?.models ?? []).map((name) => (
                  <li key={name} className={cn('flex min-h-[52px] items-center gap-3 border-t border-line px-[18px] py-2', name === judge && 'bg-amber-soft/45')}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold break-words text-strong">{name}</span>
                      <ModelPlace place={models.data?.details?.find((item) => item.name === name)} />
                      {own.has(name) && <span className="block text-xs text-warn">{t('this agent uses it: a model likes its own answers')}</span>}
                    </span>
                    <Button size="sm" aria-pressed={name === judge} disabled={!canEdit} aria-label={t('Choose {0}', name)} onClick={() => reset(() => setJudge(name))}>
                      {name === judge ? t('Chosen') : t('Choose')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {judge && (
            <Card className="overflow-hidden">
              <CardHeader title={t('Do you say the same?')} note={rows.length > 0 ? t('{0} of {1} · answers of the last gate', both.length, rows.length) : undefined} />
              {samples.error ? (
                <ErrorState error={samples.error} />
              ) : samples.isPending ? (
                <Spinner />
              ) : rows.length === 0 ? (
                <EmptyState title={t('No answers yet.')}>{t('Run a gate for this agent first. Its answers come here.')}</EmptyState>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>{t('Question')}</Th>
                      <Th>{t('Answer')}</Th>
                      <Th>{t('You')}</Th>
                      <Th>{t('Judge')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const verdict = verdicts[row.item_id];
                      const said = mine[row.item_id];
                      return (
                        <tr key={row.item_id} className="align-top">
                          <Td className="min-w-40 text-[13px] break-words">{Object.values(row.fields).map(String).join(' · ')}</Td>
                          <Td className="min-w-48 text-[13px] break-words text-ink-soft">
                            {row.answer}
                            {row.expected && <span className="mt-1 block text-xs text-ink-muted">{t('expected: {0}', row.expected)}</span>}
                          </Td>
                          <Td>
                            <span className="flex gap-1.5">
                              {[true, false].map((good) => (
                                <Button
                                  key={String(good)}
                                  size="sm"
                                  aria-pressed={said === good}
                                  variant={said === good ? 'primary' : 'secondary'}
                                  disabled={!canEdit || ask.isPending || !question.trim()}
                                  aria-label={good ? t('{0} is good', row.item_id) : t('{0} is bad', row.item_id)}
                                  onClick={() => say(row.item_id, good)}
                                >
                                  {good ? t('good') : t('bad')}
                                </Button>
                              ))}
                            </span>
                          </Td>
                          <Td>
                            {said === undefined ? (
                              <span className="text-xs text-ink-muted">{t('hidden')}</span>
                            ) : verdict ? (
                              <span title={verdict.text}>
                                <StateChip tone={verdict.good === said ? 'good' : 'bad'}>{verdict.good ? t('GOOD') : t('BAD')}</StateChip>
                              </span>
                            ) : (
                              <span className="text-xs text-ink-muted">…</span>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </Card>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHeader title={t('What it checks')} />
            <div className="grid gap-4 border-t border-line p-[18px]">
              <TextAreaField
                label={t('Question to the judge')}
                rows={3}
                maxLength={2000}
                value={question}
                disabled={!canEdit}
                className="font-sans text-sm"
                onChange={(event) => reset(() => setQuestion(event.target.value))}
              />
              <SelectField
                label={t('At least this share must be good (low end)')}
                value={limit}
                disabled={!canEdit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  if (kept && settings.judge) put(true, Number(event.target.value));
                }}
              >
                {[...new Set([...LOW_ENDS, limit])].sort().map((value) => (
                  <option key={value} value={value}>
                    {value.toFixed(2)}
                  </option>
                ))}
              </SelectField>
            </div>
          </Card>
          <Card>
            <CardHeader title={t('In the gate')} />
            <ul className="text-[13px]">
              <li className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-[18px] py-2">
                <span>
                  <b className="block text-strong">{t('Match')}</b>
                  <span className="text-xs text-ink-muted">{t('the words are right')}</span>
                </span>
                <StateChip tone="none">{t('AS BEFORE')}</StateChip>
              </li>
              <li className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-[18px] py-2">
                <span className="min-w-0 break-words">
                  <b className="block text-strong">{t('Judge')}</b>
                  <span className="text-xs text-ink-muted">{judge ? t('{0} says good', judge) : t('no judge yet')}</span>
                </span>
                {kept ? <span className="font-mono text-link">≥ {limit.toFixed(2)}</span> : <StateChip tone="none">{t('OFF')}</StateChip>}
              </li>
            </ul>
            <p className="border-t border-line px-[18px] py-3 text-xs text-ink-muted">
              {t('If the judge does not answer, the gate ends with ERROR, not with PASS. When the judge or its question changes, the next nightly check runs again.')}
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
