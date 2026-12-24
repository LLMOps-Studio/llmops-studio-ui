import { Handle, Position, type NodeProps } from '@xyflow/react';
import { cn } from '../lib/utils';
import { portColor, type StudioNode } from './model';
import { NodeStory } from './NodeStory';
import { nodeTag } from './nodeTag';
import { t } from '../i18n';

const STATUS: Record<string, string> = {
  succeeded: 'bg-pass-bar',
  failed: 'bg-fail-bar',
  running: 'bg-primary-500 animate-pulse',
  skipped: 'bg-line-strong',
  pending: 'bg-line-strong',
};

const PORT_ROW_PX = 22;
const PORTS_TOP_PX = 104;

/** A node on the canvas: category, title, status and typed ports. */
export function StudioNodeCard({ id, data, selected }: NodeProps<StudioNode>) {
  const { spec, status, issues } = data;
  const rows = Math.max(spec.inputs.length, spec.outputs.length);
  return (
    <div
      className={cn(
        'group/node w-60 rounded-xl border bg-pop text-left shadow-[0_6px_16px_rgba(2,6,23,.25)] transition-colors',
        issues.length ? 'border-fail-bar' : selected ? 'border-primary-500' : 'border-line-strong',
      )}
      style={{ minHeight: PORTS_TOP_PX + rows * PORT_ROW_PX + 8 }}
    >
      <div className="flex items-center justify-between px-3 pt-2.5">
        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase" style={{ color: nodeTag(spec.category).colour }}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: nodeTag(spec.category).colour }} />
          {nodeTag(spec.category).label}
        </span>
        {status && <span title={status} aria-label={t('status {0}', status)} className={cn('size-2 rounded-full', STATUS[status] ?? 'bg-line-strong')} />}
      </div>
      <div className="px-3 pt-1.5">
        <p className="truncate text-[13px] font-semibold text-strong">{spec.title}</p>
        <p className="truncate font-mono text-[10px] text-ink-muted">{id}</p>
        <NodeStory type={spec.type} colour={nodeTag(spec.category).colour} className="mt-1.5 h-6" />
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

function PortHandle({ kind, name, type, index }: { kind: 'source' | 'target'; name: string; type: string; index: number }) {
  const top = PORTS_TOP_PX + index * PORT_ROW_PX;
  const left = kind === 'target';
  return (
    <>
      <Handle
        type={kind}
        id={name}
        position={left ? Position.Left : Position.Right}
        style={{ top: top + 7, background: portColor(type), width: 10, height: 10, border: '2px solid var(--eb-pop)' }}
        title={`${name}: ${type}`}
      />
      <span
        className={cn('pointer-events-none absolute font-mono text-[10px] text-ink-soft', left ? 'left-3' : 'right-3')}
        style={{ top }}
      >
        {name}
      </span>
    </>
  );
}
