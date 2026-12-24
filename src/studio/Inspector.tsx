import { Trash2 } from 'lucide-react';
import type { NodeRun } from '../api/types';
import { Button, Mono } from '../components/ui';
import { formatSeconds } from '../lib/format';
import { portColor, type StudioNode } from './model';
import { NodeStory } from './NodeStory';
import { nodeTag } from './nodeTag';
import { SchemaForm } from './SchemaForm';
import { t } from '../i18n';

interface InspectorProps {
  node: StudioNode | undefined;
  /** How many nodes are selected. */
  chosen: number;
  run: NodeRun | undefined;
  readOnly: boolean;
  onConfig: (config: Record<string, unknown>) => void;
  onDelete: () => void;
}

/** The selected node: its config form, ports, issues and last run. */
export function Inspector({ node, chosen, run, readOnly, onConfig, onDelete }: InspectorProps) {
  if (chosen > 1) {
    return (
      <aside aria-label={t('Node settings')} className="eb-pop flex w-[300px] shrink-0 flex-col gap-3 rounded-[14px] border border-line bg-surface p-[18px] text-sm">
        <span className="font-semibold text-strong">{t('{0} nodes selected', chosen)}</span>
        <span className="text-xs text-ink-muted">{t('Drag one of them to move them all.')}</span>
        {!readOnly && (
          <Button size="sm" variant="danger" onClick={onDelete} className="self-start">
            <Trash2 aria-hidden className="size-4" /> {t('Delete {0} nodes', chosen)}
          </Button>
        )}
      </aside>
    );
  }
  if (!node) {
    return (
      <aside aria-label={t('Node settings')} className="eb-enter hidden w-[300px] shrink-0 rounded-[14px] border border-line bg-surface p-[18px] text-sm text-ink-muted md:block">
        {t('Select a node to edit its settings. Connect an output to an input of the same type.')}
      </aside>
    );
  }
  const { spec, config, issues, status } = node.data;
  return (
    <aside aria-label={t('Node settings')} className="eb-pop flex w-[300px] shrink-0 flex-col overflow-y-auto rounded-[14px] border border-line bg-surface">
      <div className="border-b border-line p-[18px]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-wide uppercase" style={{ color: nodeTag(spec.category).colour }}>
              {nodeTag(spec.category).label}
            </p>
            <p className="text-base font-semibold text-strong">{spec.title}</p>
            <Mono className="text-[11px] text-ink-muted">{node.id}</Mono>
          </div>
          {!readOnly && (
            <Button size="sm" variant="ghost" onClick={onDelete} aria-label={t('Delete {0}', node.id)}>
              <Trash2 aria-hidden className="size-4" />
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-muted">{spec.description}</p>
        <NodeStory type={spec.type} colour={nodeTag(spec.category).colour} className="mt-3 text-xs" />
      </div>
      {issues.length > 0 && (
        <ul className="space-y-1 border-b border-line bg-fail-bg/30 p-4 text-xs text-fail">
          {issues.map((issue) => (
            <li key={`${issue.code}-${issue.port ?? ''}-${issue.message}`}>{issue.message}</li>
          ))}
        </ul>
      )}
      <fieldset disabled={readOnly} className="border-b border-line p-4">
        <legend className="sr-only">{t('Settings')}</legend>
        <SchemaForm schema={spec.config_schema} value={config} onChange={onConfig} />
      </fieldset>
      <div className="grid grid-cols-2 gap-3 border-b border-line p-4 text-xs">
        <Ports title={t('Inputs')} ports={spec.inputs} />
        <Ports title={t('Outputs')} ports={spec.outputs} />
      </div>
      {status && (
        <div className="p-4 text-xs">
          <p className="mb-1 font-medium text-ink-soft">{t('Last run')}</p>
          <p className="text-ink-muted">
            {status}
            {run?.duration_s !== null && run?.duration_s !== undefined && ` · ${formatSeconds(run.duration_s)}`}
            {run && run.attempts > 1 && t(' · {0} attempts', run.attempts)}
          </p>
          {run?.error_message && <p className="mt-1 break-words text-fail">{run.error_message}</p>}
        </div>
      )}
    </aside>
  );
}

function Ports({ title, ports }: { title: string; ports: { name: string; type: string; required?: boolean }[] }) {
  return (
    <div>
      <p className="mb-1 font-medium text-ink-soft">{title}</p>
      {ports.length === 0 && <p className="text-ink-muted">{t('none')}</p>}
      <ul className="space-y-0.5">
        {ports.map((port) => (
          <li key={port.name} className="flex flex-wrap items-center gap-x-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: portColor(port.type) }} />
            <Mono className="text-[11px]">{port.name}</Mono>
            {port.type !== port.name && <span className="text-ink-muted">{port.type}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
