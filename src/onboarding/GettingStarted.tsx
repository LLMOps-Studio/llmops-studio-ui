import { CheckCircle2, Circle, X } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { useAgents, useFleet, useProjects, useRecentGates } from '../api/queries';
import { Card, CardHeader } from '../components/ui';
import { cn } from '../lib/utils';
import { t } from '../i18n';

interface Step {
  title: string;
  detail: string;
  to: string;
  done: boolean;
}

/**
 * Whether the five-step card is open on Fleet. It is closed by default: the
 * Fleet header shows "Setup n of 5"; the tour item of the ? menu opens it.
 */
export class GettingStartedCard {
  static readonly OPEN_KEY = 'evenbeam.getting-started.open';
  private static listeners = new Set<() => void>();

  static isHidden(): boolean {
    return window.localStorage.getItem(GettingStartedCard.OPEN_KEY) !== '1';
  }

  static hide(): void {
    window.localStorage.removeItem(GettingStartedCard.OPEN_KEY);
    GettingStartedCard.listeners.forEach((listener) => listener());
  }

  static show(): void {
    window.localStorage.setItem(GettingStartedCard.OPEN_KEY, '1');
    GettingStartedCard.listeners.forEach((listener) => listener());
  }

  static subscribe(listener: () => void): () => void {
    GettingStartedCard.listeners.add(listener);
    return () => GettingStartedCard.listeners.delete(listener);
  }
}

/** The first five steps of a release, each ticked from real data; null while loading. */
function useSetupSteps(): Step[] | null {
  const projects = useProjects();
  const agents = useAgents();
  const fleet = useFleet();
  const gates = useRecentGates(50);
  if (projects.isPending || agents.isPending || fleet.isPending || gates.isPending) return null;

  const firstAgent = agents.data?.[0];
  const steps: Step[] = [
    {
      title: t('Choose a project'),
      detail: t('Your personal project is ready. A team project is open to the members of its team.'),
      to: '/projects',
      done: (projects.data?.length ?? 0) > 0,
    },
    { title: t('Register an agent'), detail: t('An agent has a type (chat, extraction, rag) that picks its gate suite.'), to: '/agents', done: Boolean(firstAgent) },
    {
      title: t('Push a version'),
      detail: t('A version is a model plus a prompt. The same spec gives the same version hash.'),
      to: firstAgent ? `/agents/${firstAgent.project}/${firstAgent.slug}` : '/agents',
      done: (fleet.data?.length ?? 0) > 0,
    },
    { title: t('Run a release gate'), detail: t('The gate scores the version on the suite and gives PASS, FAIL or NOT_ENOUGH_DATA.'), to: '/gates', done: (gates.data?.length ?? 0) > 0 },
    { title: t('Promote to production'), detail: t('Only a version with a PASS gate can go to production.'), to: '/fleet', done: (fleet.data ?? []).some((entry) => entry.stage === 'production') },
  ];
  return steps;
}

/** "Setup 3 of 5 · next: run a gate" in the Fleet header (canvas: Fleet). */
export function SetupProgress() {
  const steps = useSetupSteps();
  if (!steps) return null;
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  if (!next) return null;
  return (
    <span className="text-xs text-ink-muted">
      {t('Setup {0} of {1}', done, steps.length)} ·{' '}
      <Link to={next.to} className="text-link hover:underline">
        {t('next: {0}', next.title.toLowerCase())}
      </Link>
    </span>
  );
}

/** The five steps as a card on Fleet, when the user opens the tour from the ? menu. */
export function GettingStarted() {
  const steps = useSetupSteps();
  const hidden = useSyncExternalStore(GettingStartedCard.subscribe, GettingStartedCard.isHidden, () => true);
  if (hidden || !steps) return null;
  const done = steps.filter((step) => step.done).length;

  return (
    <Card className="eb-pop">
      <CardHeader
        title={t('Getting started · {0} of {1} done', done, steps.length)}
        actions={
          <div className="flex items-center gap-3 text-xs">
            <Link to="/help" className="text-link hover:underline">
              {t('How to use')}
            </Link>
            <button type="button" onClick={() => GettingStartedCard.hide()} aria-label={t('Close the tour')} className="text-ink-muted hover:text-ink">
              <X aria-hidden className="size-4" />
            </button>
          </div>
        }
      />
      <ol className="grid gap-2.5 px-5 pb-[18px] sm:grid-cols-5">
        {steps.map((step, index) => {
          const current = !step.done && steps.slice(0, index).every((item) => item.done);
          return (
            <li key={step.title}>
              <Link to={step.to} className="flex h-full flex-col gap-1.5 rounded-lg p-1 transition-colors hover:bg-raised/50">
                <span aria-hidden className={cn('h-1.5 rounded-[3px]', step.done ? 'bg-done' : current ? 'bg-primary-500' : 'bg-track')} />
                <span className={cn('flex items-center gap-1.5 text-[13px] font-semibold', step.done || current ? 'text-strong' : 'text-ink-muted')}>
                  {step.done ? <CheckCircle2 aria-label={t('done')} className="size-3.5 text-done" /> : <Circle aria-label={t('to do')} className="size-3.5" />}
                  {index + 1}. {step.title}
                </span>
                <span className="text-xs text-ink-muted">{step.detail}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
