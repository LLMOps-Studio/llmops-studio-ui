import { ArrowRight, Check, FlaskConical, Plus, RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import type { Agent, GateRun, Stage, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, Mono, StageBadge, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { STAGE_MOVES } from './moves';
import { NextStep } from './NextStep';

interface StateLineProps {
  agent: Agent;
  version: Version;
  production: Version | undefined;
  gate: GateRun | undefined;
  onMove: (to: Stage) => void;
  /** Missing when the gate form is on the page already. */
  onGate?: () => void;
  onNewVersion: () => void;
}

/** Where the chosen version is and the one thing to do next. */
export function StateLine({ agent, version, production, gate, onMove, onGate, onNewVersion }: StateLineProps) {
  const access = useAccess();
  const can = (permission: string) => access?.canIn(permission, agent.team, agent.project) ?? false;
  const next = NextStep.of({ version, production, gate, can });
  const action = next.action;
  const others = STAGE_MOVES[version.stage].filter((move) => can(move.permission) && !(action?.kind === 'move' && action.to === move.to));
  const main = cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary);
  return (
    <Card aria-label={t('State of v{0}', version.number)} className="flex flex-col gap-3.5 px-5 py-[18px]">
      <div className="flex flex-wrap items-center gap-2.5 text-sm">
        <Mono className="text-strong">{version.ref}</Mono>
        <StageBadge stage={version.stage} />
        {(gate || version.last_gate) && <VerdictBadge verdict={gate ? gate.verdict : version.last_gate} />}
        {gate && (
          <Link to={`/gates/${gate.id}`} className="text-ink-muted hover:text-ink">
            {t('gate #')}
            {gate.id} · {formatAgo(gate.created_at)}
          </Link>
        )}
        <span className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:flex-1 sm:justify-end">
          <span role="status" className="text-[13px] text-ink-soft">
            {next.text}
          </span>
          {others.map((move) => (
            <Button key={move.to} size="sm" variant={move.to === 'retired' ? 'ghost' : 'secondary'} onClick={() => onMove(move.to)}>
              {move.label}
            </Button>
          ))}
          {action?.kind === 'open' && (
            <Link to={`/gates/${action.gate}`} className={main}>
              {next.label} <ArrowRight aria-hidden className="size-4" />
            </Link>
          )}
          {action?.kind === 'gate' && onGate && (
            <Button variant="primary" onClick={onGate}>
              <FlaskConical aria-hidden className="size-4" /> {next.label}
            </Button>
          )}
          {action?.kind === 'version' && (
            <Button variant="primary" onClick={onNewVersion}>
              <Plus aria-hidden className="size-4" /> {next.label}
            </Button>
          )}
          {action?.kind === 'move' && (
            <Button variant="primary" onClick={() => onMove(action.to)}>
              {version.stage === 'retired' ? <RotateCcw aria-hidden className="size-4" /> : <Check aria-hidden className="size-4" />} {next.label}
            </Button>
          )}
        </span>
      </div>
      <Steps version={version} />
    </Card>
  );
}

function Steps({ version }: { version: Version }) {
  const candidate = ['candidate', 'production'].includes(version.stage);
  const steps = [
    { name: t('Register'), done: true },
    { name: t('Version'), done: true },
    { name: t('Gate'), done: version.last_gate === 'PASS' },
    { name: t('Candidate'), done: candidate },
    { name: t('Production'), done: version.stage === 'production' },
  ];
  const current = steps.findIndex((step) => !step.done);
  return (
    <ol aria-label={t('Release flow')} className="grid grid-cols-5 gap-2.5">
      {steps.map((step, index) => (
        <li key={step.name} className="flex flex-col gap-2">
          <span aria-hidden className={cn('h-1 rounded-[3px] transition-colors', step.done ? 'bg-done' : index === current ? 'bg-primary-500' : 'bg-track')} />
          <span className={cn('text-xs font-semibold sm:text-[13px]', step.done || index === current ? 'text-strong' : 'text-ink-muted')}>
            {step.name}
            <span className="sr-only">{step.done ? t(' (done)') : index === current ? t(' (next)') : ''}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
