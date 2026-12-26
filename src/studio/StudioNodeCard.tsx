import { ModelPlace, useModelPlace } from '../agent/ModelPlace';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { cn } from '../lib/utils';
import { portColor, type StudioNode } from './model';
import { NODE_WIDTH, nodeHeight, portTop } from './nodeSize';
import { nodeTag } from './nodeTag';
import { nodeValue } from './nodeValue';
import { NodePicture } from './NodePicture';
import { t } from '../i18n';

const STATUS: Record<string, string> = {
  succeeded: 'bg-pass-bar',
  failed: 'bg-fail-bar',
  running: 'bg-primary-500 animate-pulse',
  skipped: 'bg-line-strong',
  pending: 'bg-line-strong',
};

/** A node on the canvas: what it does as a picture, its main setting and its ports. */
export function StudioNodeCard({ data, selected }: NodeProps<StudioNode>) {
  const { spec, config, status, issues, unused, result } = data;
  const tag = nodeTag(spec.category);
  return (
    <div
      className={cn(
        'eb-art-host rounded-xl border bg-pop text-left shadow-[0_6px_16px_rgba(2,6,23,.3)] transition-colors',
        (selected || status === 'running') && 'eb-art-play',
        issues.length ? 'border-fail-bar' : selected || status === 'running' ? 'border-primary-500' : 'border-line-strong',
      )}
      style={{ width: NODE_WIDTH, height: nodeHeight(spec) }}
    >
      <div className="flex flex-col gap-[3px] px-3 pt-2.5">
        <span className="flex items-center gap-1.5 text-[11px] leading-[14px] font-bold tracking-[.04em] uppercase" style={{ color: tag.colour }}>
          <span aria-hidden className="size-[7px] rounded-full" style={{ background: tag.colour }} />
          {tag.label}
          {status && <span role="img" title={status} aria-label={t('status {0}', status)} className={cn('ml-auto size-2 rounded-full', STATUS[status] ?? 'bg-line-strong')} />}
        </span>
        <span className="flex justify-between gap-1.5 text-[13px] leading-[18px] font-semibold text-strong">
          <span className="truncate" title={spec.title}>
            {spec.title}
          </span>
          {unused && <span className="shrink-0 text-[11px] text-link">{t('not used')}</span>}
        </span>
        <NodePicture type={spec.type} className="my-0.5" />
        <span className="flex h-[15px] min-w-0 items-center gap-1.5">
          {spec.type === 'model_ref' && <NodePlace alias={String(config.alias ?? '')} />}
          <span className={cn('truncate font-mono text-[11px] leading-[15px]', result ? (result === 'FAIL' ? 'text-fail' : 'text-pass') : 'text-ink-muted')}>{result ?? nodeValue(spec.type, config)}</span>
        </span>
      </div>
      {spec.inputs.map((port, index) => (
        <PortHandle key={`in-${port.name}`} kind="target" name={port.name} type={port.type} index={index} />
      ))}
      {spec.outputs.map((port, index) => (
        <PortHandle key={`out-${port.name}`} kind="source" name={port.name} type={port.type} index={index} />
      ))}
    </div>
  );
}

function NodePlace({ alias }: { alias: string }) {
  return <ModelPlace bare place={useModelPlace(alias)} />;
}

function PortHandle({ kind, name, type, index }: { kind: 'source' | 'target'; name: string; type: string; index: number }) {
  const left = kind === 'target';
  return (
    <>
      <Handle
        type={kind}
        id={name}
        position={left ? Position.Left : Position.Right}
        style={{ top: portTop(index), background: portColor(type), width: 12, height: 12, border: '2px solid var(--eb-pop)' }}
        title={`${name}: ${type}`}
      />
      <span className={cn('pointer-events-none absolute max-w-[78px] truncate font-mono text-[11px] leading-4 text-ink-soft', left ? 'left-3.5' : 'right-3.5')} style={{ top: portTop(index) - 8 }}>
        {name}
      </span>
    </>
  );
}
