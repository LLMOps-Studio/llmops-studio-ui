import { ModelOptions } from '../agent/ModelPlace';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useModels, useProjects } from '../api/queries';
import { useCheckServices, useMoveOwnSuite, useOwnSuite, useRemoveOwnSuite, useSaveOwnSuite, useSuiteTrial } from '../api/suites';
import type { OwnSuite, Suite } from '../api/types';
import { useAccess } from '../auth/session';
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Mono,
  PageHeader,
  SelectField,
  Spinner,
  StateBar,
  StateChip,
  Table,
  Td,
  TextAreaField,
  Th,
  VerdictBadge,
  useToast,
  type StateTone,
} from '../components/ui';
import { Limits, type LimitWord } from '../gates/Limits';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { NotesCard } from './NotesCard';

const STEPS = [
  ['draft', t('Draft')],
  ['proposed', t('Proposed')],
  ['published', t('Published')],
] as const;
const STATES: Record<OwnSuite['state'], { word: string; tone: StateTone }> = {
  draft: { word: t('DRAFT'), tone: 'none' },
  proposed: { word: t('PROPOSED'), tone: 'wait' },
  published: { word: t('PUBLISHED'), tone: 'good' },
};
const WORDS: Record<LimitWord, { text: string; ink: string }> = {
  '': { text: '', ink: '' },
  new: { text: t('new'), ink: 'text-pass' },
  stricter: { text: t('stricter'), ink: 'text-pass' },
  looser: { text: t('looser'), ink: 'text-fail' },
  removed: { text: t('taken out'), ink: 'text-fail' },
};

/** An own gate of a project: draft, proposed to a lead, published (canvas: Proposal). */
export function OwnSuitePage() {
  const { project = '', name = '' } = useParams();
  const own = useOwnSuite(project, name);
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            {project} /{' '}
            <Link to="/suites" className="hover:text-ink">
              {t('Suites')}
            </Link>
          </>
        }
        title={name}
      />
      {own.error ? <ErrorState error={own.error} /> : own.data ? <OwnSuiteView key={own.data.changed_at} own={own.data} /> : <Spinner />}
    </Page>
  );
}

function OwnSuiteView({ own }: { own: OwnSuite }) {
  const access = useAccess();
  const team = useProjects().data?.find((item) => item.slug === own.project)?.team ?? null;
  const canWrite = access?.canIn('version.create', team, own.project) ?? false;
  const canPublish = access?.canIn('agent.update', team, own.project) ?? false;
  const save = useSaveOwnSuite(own.project);
  const move = useMoveOwnSuite(own.project, own.name);
  const remove = useRemoveOwnSuite(own.project);
  const navigate = useNavigate();
  const toast = useToast();
  const trial = useSuiteTrial(own.project, own.name, own.changed_at);
  const [draft, setDraft] = useState<Suite>(own.draft);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  useEffect(() => setDraft(own.draft), [own.draft]);
  const edit = canWrite && (own.state === 'draft' || editing);
  const dirty = JSON.stringify(draft) !== JSON.stringify(own.draft);
  const limits = Limits.of(draft, own.base_suite);
  const sum =
    (['new', 'stricter', 'looser', 'removed'] as const)
      .map((word) => [limits.filter((limit) => limit.word === word).length, WORDS[word].text] as const)
      .filter(([count]) => count > 0)
      .map(([count, word]) => `${count} ${word}`)
      .join(' · ') || t('no change');
  const failed = { onError: (error: Error) => toast(error.message, 'error') };
  const put = (then?: () => void) =>
    save.mutate(
      { name: own.name, base: own.base, suite: draft },
      {
        ...failed,
        onSuccess: () => {
          setEditing(false);
          toast(t('Draft saved.'), 'success');
          then?.();
        },
      },
    );
  const latest = own.versions.at(-1);
  const at = STEPS.findIndex(([state]) => state === own.state);
  const moved = trial.data?.filter((row) => row.before !== row.after).length ?? 0;
  return (
    <>
      <StateBar
        label={t('State')}
        state={own.state === 'proposed' && canPublish ? t('WAITS FOR YOU') : STATES[own.state].word}
        tone={STATES[own.state].tone}
        line={
          own.state === 'draft'
            ? t('{0} works on it. No agent uses the draft.', own.changed_by ?? t('a removed user'))
            : own.state === 'proposed'
              ? canPublish
                ? t('from {0}', own.changed_by ?? t('a removed user'))
                : t('waits for a lead')
              : own.used_by.length > 0
                ? t('{0} uses it', own.used_by.join(', '))
                : t('No agent uses it yet. Choose it in the settings of an agent.')
        }
      >
        {dirty && (
          <Button variant="primary" busy={save.isPending} onClick={() => put()}>
            {t('Save the draft')}
          </Button>
        )}
        {!dirty && own.state === 'draft' && canWrite && !canPublish && (
          <Button variant="primary" busy={move.isPending} onClick={() => move.mutate({ to: 'propose' }, failed)}>
            {t('Propose')}
          </Button>
        )}
        {!dirty && own.state === 'proposed' && canPublish && !asking && <Button onClick={() => setAsking(true)}>{t('Ask for a change')}</Button>}
        {!dirty && own.state !== 'published' && canPublish && (
          <Button variant="primary" busy={move.isPending} onClick={() => move.mutate({ to: 'publish' }, { ...failed, onSuccess: () => toast(own.used_by.length > 0 ? t('Published. The next gate uses it.') : t('Published. Choose it in the settings of an agent.'), 'success') })}>
            {t('Publish')}
          </Button>
        )}
        {own.state !== 'draft' && canWrite && !editing && !asking && <Button onClick={() => setEditing(true)}>{own.state === 'published' ? t('Make a new version') : t('Change')}</Button>}
      </StateBar>
      <ol aria-label={t('State')} className="grid grid-cols-3 gap-2.5">
        {STEPS.map(([state, label], index) => (
          <li key={state} aria-current={index === at ? 'step' : undefined} className="flex flex-col gap-2">
            <span aria-hidden className={cn('h-1 rounded-[3px]', index < at || at === 2 ? 'bg-done' : index === at ? 'bg-primary-500' : 'bg-track')} />
            <span className={cn('text-[13px] font-semibold', index === at ? 'text-strong' : 'text-ink-muted')}>{label}</span>
          </li>
        ))}
      </ol>
      {asking && (
        <Card className="eb-enter grid gap-3 p-[18px]">
          <TextAreaField label={t('What must change?')} rows={3} autoFocus maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} className="font-sans text-sm" />
          <div className="flex gap-2">
            <Button variant="primary" busy={move.isPending} disabled={!reason.trim()} onClick={() => move.mutate({ to: 'return', reason: reason.trim() }, failed)}>
              {t('Send back')}
            </Button>
            <Button onClick={() => setAsking(false)}>{t('Cancel')}</Button>
          </div>
        </Card>
      )}
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader title={t('Checks')} note={`${t('from {0}', own.base)} · ${sum}`} />
            <ul aria-label={t('Checks')}>
              {limits.map((limit) => (
                <li key={limit.id} className="flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line px-[18px] py-2 text-[13px]">
                  <span className={cn('min-w-36 flex-1 font-semibold', limit.value === undefined ? 'text-ink-muted line-through' : 'text-strong')}>{limit.name}</span>
                  {limit.word && <span className={cn('text-xs font-semibold', WORDS[limit.word].ink)}>{WORDS[limit.word].text}</span>}
                  {limit.before !== undefined && limit.word !== '' && <span className="font-mono text-xs text-ink-muted">{t('was {0}', Limits.show(limit.id, limit.before))}</span>}
                  {limit.value !== undefined && edit && (
                    <Button size="sm" className="px-2" aria-label={t('{0}: lower number', limit.name)} onClick={() => setDraft(Limits.with(draft, limit.id, Limits.step(limit.id, limit.value!, -1)))}>
                      <Minus aria-hidden className="size-3.5" />
                    </Button>
                  )}
                  <span className="min-w-16 text-center font-mono text-link">{limit.value === undefined ? '–' : Limits.show(limit.id, limit.value)}</span>
                  {limit.value !== undefined && edit && (
                    <>
                      <Button
                        size="sm"
                        className="px-2"
                        aria-label={t('{0}: higher number', limit.name)}
                        onClick={() => setDraft(Limits.with(draft, limit.id, Limits.step(limit.id, limit.value!, 1)))}
                      >
                        <Plus aria-hidden className="size-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="px-2" aria-label={t('Take out {0}', limit.name)} onClick={() => setDraft(Limits.with(draft, limit.id, undefined))}>
                        <Trash2 aria-hidden className="size-3.5" />
                      </Button>
                    </>
                  )}
                  {limit.value === undefined && edit && (
                    <Button
                      size="sm"
                      onClick={() => setDraft(limit.id === 'judge' || limit.id === 'service' ? { ...draft, [limit.id]: own.base_suite?.[limit.id] } : Limits.with(draft, limit.id, limit.before))}
                    >
                      {t('Put back')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
          {edit && <AddChecks project={own.project} draft={draft} onChange={setDraft} />}
          <NotesCard project={own.project} team={team} kind="suite" target={own.name} title={t('Comments')} />
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader
              title={t('On the last 5 versions')}
              note={dirty ? t('save the draft to see the change') : trial.data && (moved === 0 ? t('no verdict changes') : t('{0} verdicts change', moved))}
            />
            {trial.error ? (
              <ErrorState error={trial.error} />
            ) : trial.isPending ? (
              <Spinner />
            ) : trial.data.length === 0 ? (
              <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No agent of the project ran this gate yet.')}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t('Version')}</Th>
                    <Th>{t('Now')}</Th>
                    <Th>{t('With the draft')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {trial.data.map((row) => (
                    <tr key={row.version} className={cn('align-top', row.before !== row.after && 'bg-amber-soft/45')}>
                      <Td>
                        <Link to={`/gates/${row.gate_id}`} className="font-semibold text-strong hover:underline">
                          {row.version}
                        </Link>
                      </Td>
                      <Td>
                        <VerdictBadge verdict={row.before} />
                      </Td>
                      <Td>
                        {row.after === 'UNKNOWN' ? <StateChip tone="none">{t('NEEDS A GATE')}</StateChip> : <VerdictBadge verdict={row.after} />}
                        {row.why && <span className="mt-1 block text-xs text-ink-muted">{row.why}</span>}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card>
            <CardHeader title={t('Versions')} />
            {latest ? (
              <ul className="text-[13px]">
                {[...own.versions].reverse().map((version) => (
                  <li key={version.number} className="flex min-h-10 items-center justify-between gap-3 border-t border-line px-[18px] py-1.5">
                    <Mono className="text-strong">{`${own.name}@${version.number}`}</Mono>
                    <span className="text-xs text-ink-muted">{version.published_by ?? t('a removed user')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('Not published yet.')}</p>
            )}
          </Card>
          {canPublish && own.used_by.length === 0 && (
            <RemoveSuite name={own.name} busy={remove.isPending} onRemove={() => remove.mutate(own.name, { ...failed, onSuccess: () => navigate('/suites') })} />
          )}
        </div>
      </div>
    </>
  );
}

function RemoveSuite({ name, busy, onRemove }: { name: string; busy: boolean; onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure)
    return (
      <Button variant="ghost" className="self-start" onClick={() => setSure(true)}>
        <Trash2 aria-hidden className="size-4" /> {t('Delete this gate')}
      </Button>
    );
  return (
    <Card role="group" aria-label={t('Delete this gate')} className="flex flex-wrap items-center gap-2 p-4 text-[13px]">
      {t('Delete {0} with its versions? Results of old gates stay.', name)}
      <Button size="sm" variant="danger" busy={busy} onClick={onRemove}>
        {t('Delete')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setSure(false)}>
        {t('Cancel')}
      </Button>
    </Card>
  );
}

/** A judge or an own service as one more check. */
function AddChecks({ project, draft, onChange }: { project: string; draft: Suite; onChange: (draft: Suite) => void }) {
  const list = useModels(project).data;
  const models = list?.models ?? [];
  const services = useCheckServices(project).data ?? [];
  return (
    <Card>
      <CardHeader title={t('Checks of free text')} />
      <div className="grid gap-4 border-t border-line p-[18px]">
        <SelectField
          label={t('Judge model')}
          value={draft.judge?.model ?? ''}
          onChange={(event) =>
            onChange({
              ...draft,
              judge: event.target.value
                ? {
                    model: event.target.value,
                    question: draft.judge?.question || t('Is the answer correct and does it name the reason? Answer yes or no.'),
                    min_ci_lower: draft.judge?.min_ci_lower ?? 0.7,
                  }
                : null,
            })
          }
        >
          <option value="">{t('none')}</option>
          <ModelOptions names={[...new Set([...models, ...(draft.judge ? [draft.judge.model] : [])])]} details={list?.details} />
        </SelectField>
        {draft.judge && (
          <TextAreaField
            label={t('Question to the judge')}
            rows={2}
            maxLength={2000}
            value={draft.judge.question}
            className="min-h-16 font-sans text-sm"
            onChange={(event) => onChange({ ...draft, judge: { ...draft.judge!, question: event.target.value } })}
          />
        )}
        <SelectField
          label={t('Own service')}
          value={draft.service?.name ?? ''}
          hint={services.length === 0 ? t('Add a service in the settings of an agent first.') : undefined}
          onChange={(event) => onChange({ ...draft, service: event.target.value ? { name: event.target.value, min_ci_lower: draft.service?.min_ci_lower ?? 0.7 } : null })}
        >
          <option value="">{t('none')}</option>
          {services.map((service) => (
            <option key={service.name}>{service.name}</option>
          ))}
        </SelectField>
      </div>
    </Card>
  );
}
