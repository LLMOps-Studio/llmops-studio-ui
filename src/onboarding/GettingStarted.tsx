import { CheckCircle2, Circle, X } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { useAgents, useFleet, useProjects, useRecentGates } from '../api/queries';
import { Card, CardHeader } from '../components/ui';
import { cn } from '../lib/utils';

interface Step {
  title: string;
  detail: string;
  to: string;
  done: boolean;
}

/** Whether the user hid the card; the ? menu of the top bar shows it again. */
export class GettingStartedCard {
  static readonly HIDDEN_KEY = 'evenbeam.getting-started.hidden';
  private static listeners = new Set<() => void>();

  static isHidden(): boolean {
    return window.localStorage.getItem(GettingStartedCard.HIDDEN_KEY) === '1';
  }

  static hide(): void {
    window.localStorage.setItem(GettingStartedCard.HIDDEN_KEY, '1');
    GettingStartedCard.listeners.forEach((listener) => listener());
  }

  static show(): void {
    window.localStorage.removeItem(GettingStartedCard.HIDDEN_KEY);
    GettingStartedCard.listeners.forEach((listener) => listener());
  }

  static subscribe(listener: () => void): () => void {
    GettingStartedCard.listeners.add(listener);
    return () => GettingStartedCard.listeners.delete(listener);
  }
}

/**
 * The first five steps of a release, each ticked from real data. It shows
 * on the Fleet page until every step is done or the user hides it.
 */
export function GettingStarted() {
  const projects = useProjects();
  const agents = useAgents();
  const fleet = useFleet();
  const gates = useRecentGates(50);
  const hidden = useSyncExternalStore(GettingStartedCard.subscribe, GettingStartedCard.isHidden, () => false);

  if (hidden || projects.isPending || agents.isPending || fleet.isPending || gates.isPending) return null;

  const firstAgent = agents.data?.[0];
  const steps: Step[] = [
    {
      title: 'Choose a project',
      detail: 'Your personal project is ready. A team project is open to the members of its team.',
      to: '/projects',
      done: (projects.data?.length ?? 0) > 0,
    },
    { title: 'Register an agent', detail: 'An agent has a type (chat, extraction, rag) that picks its gate suite.', to: '/agents', done: Boolean(firstAgent) },
    {
      title: 'Push a version',
      detail: 'A version is a model plus a prompt. The same spec gives the same version hash.',
      to: firstAgent ? `/agents/${firstAgent.project}/${firstAgent.slug}` : '/agents',
      done: (fleet.data?.length ?? 0) > 0,
    },
    { title: 'Run a release gate', detail: 'The gate scores the version on the suite and gives PASS, FAIL or NOT_ENOUGH_DATA.', to: '/gates', done: (gates.data?.length ?? 0) > 0 },
    { title: 'Promote to production', detail: 'Only a version with a PASS gate can go to production.', to: '/fleet', done: (fleet.data ?? []).some((entry) => entry.stage === 'production') },
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  return (
    <Card className="mb-6">
      <CardHeader
        title={`Getting started · ${done} of ${steps.length} done`}
        actions={
          <div className="flex items-center gap-3 text-xs">
            <Link to="/help" className="text-primary-300 hover:underline">
              How to use
            </Link>
            <button type="button" onClick={() => GettingStartedCard.hide()} aria-label="Hide getting started" className="text-ink-muted hover:text-ink">
              <X aria-hidden className="size-4" />
            </button>
          </div>
        }
      />
      <ol className="grid gap-px bg-line sm:grid-cols-5">
        {steps.map((step, index) => (
          <li key={step.title} className="bg-surface">
            <Link to={step.to} className="block h-full p-4 hover:bg-raised/50">
              <p className={cn('flex items-center gap-2 text-sm font-medium', step.done ? 'text-pass' : 'text-ink')}>
                {step.done ? <CheckCircle2 aria-label="done" className="size-4" /> : <Circle aria-label="to do" className="size-4 text-ink-muted" />}
                {index + 1}. {step.title}
              </p>
              <p className="mt-1 text-xs text-ink-muted">{step.detail}</p>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}
