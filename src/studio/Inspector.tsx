import { ArrowRightLeft, Cable, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { NodeDescription, NodeRun } from '../api/types';
import { Button, Mono, SelectField } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import type { StudioNode } from './model';
import { nodeSay } from './nodeArt';
import { NodePicture } from './NodePicture';
import { nodeTag } from './nodeTag';
import type { SavedValue } from './SavedValues';
import { SchemaForm } from './SchemaForm';

/** What can follow, as buttons of the panel. */
export interface NextChoice {
  key: string;
  label: string;
  spec: NodeDescription;
  /** A line to a node that is on the canvas already. */
  line?: boolean;
  onPick: () => void;
}

interface InspectorProps {
  node: StudioNode | undefined;
  /** How many nodes are selected. */
  chosen: number;
  run: NodeRun | undefined;
  readOnly: boolean;
  /** The missing step of the workflow, shown when no node is selected. */
  hint?: { title: string; why: string };
  /** The button of that step. */
  action?: ReactNode;
  next: NextChoice[];
  /** Saved datasets, models or prompts that this node can use. */
  saved: SavedValue[];
  using?: SavedValue;
  source: (field: string) => string | undefined;
  /** The values that the workflow started with. */
  original?: Record<string, unknown>;
  onConfig: (config: Record<string, unknown>) => void;
  onDelete: () => void;
  /** Opens the input and the output of the node; undefined: no run yet. */
  onData?: () => void;
}

/** The panel on the right: what the node does, its settings and what can follow. */
export function Inspector({ node, chosen, run, readOnly, hint, action, next, saved, using, source, original, onConfig, onDelete, onData }: InspectorProps) {
  const one = chosen > 1 ? undefined : node;
  return (
    <aside aria-label={t('Node settings')} className="flex min-w-0 flex-[1_1_264px] flex-col gap-3.5 rounded-2xl border border-line bg-surface p-[18px]">
      {one ? (
        <NodePanel key={one.id} node={one} run={run} readOnly={readOnly} saved={saved} using={using} source={source} original={original} onConfig={onConfig} onDelete={onDelete} onData={onData} />
      ) : (
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[17px] leading-snug font-semibold text-strong">{chosen > 1 ? t('{0} nodes selected', chosen) : (hint?.title ?? t('Select a node to see what it does.'))}</h2>
          <p className="text-[13px] leading-[1.45] text-ink-soft">{chosen > 1 ? t('Drag one of them to move them all.') : hint?.why}</p>
          {chosen < 2 && action && <div className="mt-2 flex flex-col gap-2">{action}</div>}
        </div>
      )}
      {!readOnly && chosen < 2 && next.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <span className="text-xs font-semibold tracking-[.06em] text-ink-muted uppercase">{t('Add next')}</span>
          {next.map((choice) => (
            <Button key={choice.key} size="sm" className="min-h-[38px] justify-start" title={choice.spec.description} onClick={choice.onPick}>
              {choice.line ? <Cable aria-hidden className="size-3.5 text-link" /> : <span aria-hidden className="size-2 rounded-full" style={{ background: nodeTag(choice.spec.category).colour }} />}
              {choice.label}
            </Button>
          ))}
        </div>
      )}
      {!readOnly && (
        <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t border-line pt-3 text-xs text-ink-muted">
          <Key name={t('drag')}>{t('select an area')}</Key>
          <Key name={t('Space+drag')}>{t('move the canvas')}</Key>
          <Key name={t('Shift+click')}>{t('add to selection')}</Key>
          <Key name="Del">{t('delete')}</Key>
          <Key name="Ctrl+A">{t('select all')}</Key>
        </dl>
      )}
    </aside>
  );
}

function Key({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-mono text-ink-soft">{name}</dt>
      <dd>{children}</dd>
    </>
  );
}

function NodePanel({
  node,
  run,
  readOnly,
  saved,
  using,
  source,
  original,
  onConfig,
  onDelete,
  onData,
}: Pick<InspectorProps, 'onData' | 'run' | 'readOnly' | 'saved' | 'using' | 'source' | 'original' | 'onConfig' | 'onDelete'> & { node: StudioNode }) {
  const { spec, config, issues, status } = node.data;
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-[3px]">
          <span className="text-[11px] font-bold tracking-[.04em] uppercase" style={{ color: nodeTag(spec.category).colour }}>
            {nodeTag(spec.category).label}
          </span>
          <h2 className="text-[17px] font-semibold text-strong">{spec.title}</h2>
          <Mono className="truncate text-[11px] text-ink-muted">{node.id}</Mono>
        </div>
        {!readOnly && (
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label={t('Delete {0}', node.id)}>
            <Trash2 aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      <div className="eb-art-host flex flex-col gap-3 overflow-hidden rounded-xl bg-well p-4">
        <span className="block h-[46px]">
          <NodePicture type={spec.type} className="origin-top-left scale-[1.32]" />
        </span>
        <span className="text-[13px] leading-[1.45] text-ink">{nodeSay(spec.type) || spec.description}</span>
      </div>
      {onData && (
        <Button onClick={onData}>
          <ArrowRightLeft aria-hidden className="size-4" /> {t('Input and output')}
        </Button>
      )}
      {issues.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-xl border border-fail-bar px-3 py-2.5 text-xs text-fail">
          {issues.map((issue) => (
            <li key={`${issue.code}-${issue.port ?? ''}-${issue.message}`}>{issue.message}</li>
          ))}
        </ul>
      )}
      <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-3">
        <legend className="sr-only">{t('Settings')}</legend>
        {saved.length > 0 && (
          <SelectField label={t('Use a saved one')} value={using?.key ?? ''} onChange={(event) => onConfig({ ...config, ...saved.find((item) => item.key === event.target.value)?.config })}>
            {!using && <option value="">{t('choose')}</option>}
            {saved.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </SelectField>
        )}
        <SchemaForm key={using?.key} schema={spec.config_schema} value={config} onChange={onConfig} source={source} original={original} />
      </fieldset>
      {status && (
        <div className="border-t border-line pt-3 text-xs">
          <p className="mb-1 font-medium text-ink-soft">{t('Last run')}</p>
          <p className="text-ink-muted">
            {status}
            {run?.duration_s !== null && run?.duration_s !== undefined && ` · ${formatSeconds(run.duration_s)}`}
            {run && run.attempts > 1 && t(' · {0} attempts', run.attempts)}
          </p>
          {run?.error_message && <p className="mt-1 break-words text-fail">{run.error_message}</p>}
        </div>
      )}
    </>
  );
}
