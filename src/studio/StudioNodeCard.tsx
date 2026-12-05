import { Handle, Position, type NodeProps } from '@xyflow/react';
import { cn } from '../lib/utils';
import { portColor, type StudioNode } from './model';

const STATUS: Record<string, string> = {
  succeeded: 'bg-pass',
  failed: 'bg-fail',
  running: 'bg-run animate-pulse',
  skipped: 'bg-line-strong',
  pending: 'bg-line-strong',
};

const PORT_ROW_PX = 22;
const PORTS_TOP_PX = 76;

/** A node on the canvas: category, title, status and typed ports. */
export function StudioNodeCard({ id, data, selected }: NodeProps<StudioNode>) {
  const { spec, status, issues } = data;
  const rows = Math.max(spec.inputs.length, spec.outputs.length);
  return (
    <div
      className={cn(
        'w-60 rounded-lg border bg-surface text-left shadow-lg',
        issues.length ? 'border-fail/70' : selected ? 'border-primary-400' : 'border-line-strong',
      )}
      style={{ minHeight: PORTS_TOP_PX + rows * PORT_ROW_PX + 8 }}
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <span className="text-[10px] font-medium uppercase tracking-wide text-ink-muted">{spec.category}</span>
        {status && <span title={status} aria-label={`status ${status}`} className={cn('size-2 rounded-full', STATUS[status] ?? 'bg-line-strong')} />}
      </div>
      <div className="px-3 pt-1.5">
        <p className="truncate text-sm font-medium text-ink">{spec.title}</p>
        <p className="truncate font-mono text-[10px] text-ink-muted">{id}</p>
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
        style={{ top: top + 7, background: portColor(type), width: 10, height: 10, border: '2px solid #16161a' }}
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
