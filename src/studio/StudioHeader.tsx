import { Check, Download, Ellipsis, FilePlus2, FolderOpen, Save, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAgents } from '../api/queries';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { SavedList } from './SavedWorkflows';

interface StudioHeaderProps {
  name: string;
  project: string;
  readOnly: boolean;
  nodes: number;
  lines: number;
  onName: (name: string) => void;
  onNew: () => void;
  onOpen: (id: number, version: number) => void;
  onImport: (file: File) => void;
  onExport: () => void;
  /** The version, its saved state or the save form. */
  note?: ReactNode;
  onSave?: () => void;
}

/** The page head of a workflow: the same as the head of an agent. */
export function StudioHeader({ name, project, readOnly, nodes, lines, onName, onNew, onOpen, onImport, onExport, note, onSave }: StudioHeaderProps) {
  return (
    <>
      <nav aria-label={t('Path')} className="text-sm text-ink-muted">
        {project} / {t('Workflows')} / <span className="text-ink">{name}</span>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[10px] border border-line bg-well text-[15px] font-bold text-strong">
            WF
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 className="text-[28px] leading-9 font-semibold text-strong">
              <input
                aria-label={t('Workflow name')}
                className="-ml-1.5 w-full max-w-[460px] rounded-md border border-transparent bg-transparent px-1.5 hover:border-line focus:border-primary-500 focus:outline-none"
                value={name}
                readOnly={readOnly}
                onChange={(event) => onName(event.target.value)}
              />
            </h1>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              {t('{0} nodes · {1} lines', nodes, lines)}
              {note}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onNew} aria-label={t('New workflow')}>
            <FilePlus2 aria-hidden className="size-4" /> {t('New')}
          </Button>
          {onSave && (
            <Button onClick={onSave} disabled={nodes === 0}>
              <Save aria-hidden className="size-4" /> {t('Save')}
            </Button>
          )}
          <MoreMenu onOpen={onOpen} onImport={onImport} onExport={onExport} canExport={nodes > 0} />
        </div>
      </div>
    </>
  );
}

const ITEM = 'flex min-h-[38px] items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-ink hover:bg-raised disabled:opacity-50';

function MoreMenu({ onOpen, onImport, onExport, canExport }: { onOpen: StudioHeaderProps['onOpen']; onImport: (file: File) => void; onExport: () => void; canExport: boolean }) {
  const [shown, setShown] = useState<'menu' | 'saved' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!shown) return;
    // A question of the list (Archive) opens outside of the box.
    const close = (event: MouseEvent) => !box.current?.contains(event.target as Node) && !(event.target as Element).closest('[aria-modal]') && setShown(null);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [shown]);
  const pick = (run: () => void) => () => {
    setShown(null);
    run();
  };
  return (
    <div ref={box} className="relative" onKeyDown={(event) => event.key === 'Escape' && setShown(null)}>
      <Button aria-label={t('More')} aria-expanded={shown !== null} onClick={() => setShown(shown ? null : 'menu')}>
        <Ellipsis aria-hidden className="size-4" />
      </Button>
      <input ref={file} type="file" accept=".yaml,.yml" className="hidden" aria-label={t('Import YAML file')} onChange={(event) => event.target.files?.[0] && onImport(event.target.files[0])} />
      {shown === 'menu' && (
        <div role="menu" className="eb-pop absolute top-[46px] right-0 z-30 flex w-[180px] flex-col rounded-xl border border-line-strong bg-pop p-1.5">
          <button type="button" role="menuitem" className={ITEM} onClick={() => setShown('saved')}>
            <FolderOpen aria-hidden className="size-4" /> {t('Open')}
          </button>
          <button type="button" role="menuitem" className={ITEM} onClick={pick(() => file.current?.click())}>
            <Download aria-hidden className="size-4" /> {t('Import YAML')}
          </button>
          <button type="button" role="menuitem" className={ITEM} disabled={!canExport} onClick={pick(onExport)}>
            <Upload aria-hidden className="size-4" /> {t('Export YAML')}
          </button>
        </div>
      )}
      {shown === 'saved' && (
        <div role="dialog" aria-label={t('Saved workflows')} className="eb-pop absolute top-[46px] right-0 z-30 max-h-96 w-80 overflow-y-auto rounded-xl border border-line-strong bg-pop p-1.5">
          <SavedList
            onOpen={(id, version) => {
              setShown(null);
              onOpen(id, version);
            }}
          />
        </div>
      )}
    </div>
  );
}

export interface StudioState {
  text: string;
  tone: 'wait' | 'good' | 'bad' | 'none';
  line: string;
}

const TONES: Record<StudioState['tone'], string> = { wait: 'bg-run-bg text-run', good: 'bg-pass-bg text-pass', bad: 'bg-fail-bg text-fail', none: 'bg-chip text-ink-soft' };

/** Where the workflow is on the way of an agent, and what its state is. */
export function StudioStateBar({ name, state, tried, ready, passed, live, children }: { name: string; state: StudioState; tried: boolean; ready: boolean; passed: boolean; live: boolean; children?: ReactNode }) {
  const agents = useAgents();
  const steps: { name: string; to?: string; mark: 'done' | 'now' | 'open' }[] = [
    { name: t('Agent'), to: '/agents', mark: agents.data?.length ? 'done' : 'open' },
    { name: t('Try'), to: '/labs', mark: tried ? 'done' : 'open' },
    { name: t('Build'), mark: ready ? 'done' : 'now' },
    { name: t('Gate'), to: '/gates', mark: passed ? 'done' : ready ? 'now' : 'open' },
    { name: t('Live'), to: '/fleet', mark: live ? 'done' : passed ? 'now' : 'open' },
  ];
  return (
    <section aria-label={t('State')} className="flex flex-wrap items-center gap-x-8 gap-y-2.5 rounded-2xl border border-line bg-surface px-5 py-2.5">
      <ol className="grid flex-[1_1_460px] grid-cols-5 gap-2.5">
        {steps.map((step) => {
          const inner = (
            <>
              <span aria-hidden className={cn('block h-1 w-full rounded-[3px]', step.mark === 'done' ? 'bg-done' : step.mark === 'now' ? 'bg-primary-500' : 'bg-track')} />
              <span className={cn('flex items-center gap-1 text-[13px] font-semibold', step.to ? 'text-ink-muted' : 'text-strong')}>
                {step.name}
                {step.mark === 'done' && <Check aria-label={t(' (done)')} className="sr-only" />}
              </span>
            </>
          );
          const box = 'flex min-h-[38px] flex-col justify-center gap-[7px]';
          return (
            <li key={step.name} aria-current={step.to ? undefined : 'step'}>
              {step.to ? (
                <Link to={step.to} className={cn(box, 'hover:[&_span]:text-ink')}>
                  {inner}
                </Link>
              ) : (
                <span className={box}>{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-sm">
        <span className="font-mono text-strong">{name}</span>
        <span role="status" className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold', TONES[state.tone])}>
          {state.text}
        </span>
        <span className="max-w-[340px] text-ink-muted">{state.line}</span>
        {children}
      </div>
    </section>
  );
}
