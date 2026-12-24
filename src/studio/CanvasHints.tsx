import { ViewportPortal } from '@xyflow/react';
import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { NodeDescription } from '../api/types';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import type { StudioEdge, StudioNode } from './model';
import { NODE_WIDTH, nodeHeight, portTop } from './nodeSize';
import { nodeSay } from './nodeArt';
import { NodePicture } from './NodePicture';
import { nodeTag } from './nodeTag';
import type { Link, Refusal } from './Wiring';

export interface Point {
  x: number;
  y: number;
}

const POP = 'eb-pop absolute z-20 rounded-xl border bg-pop shadow-[0_12px_32px_rgba(2,6,23,.45)]';

/** Something that belongs to a place of the workflow and moves with it. */
export function OnCanvas({ at, children }: { at: Point; children: ReactNode }) {
  return (
    <ViewportPortal>
      <div className="nodrag nopan pointer-events-auto absolute top-0 left-0 z-10" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
        {children}
      </div>
    </ViewportPortal>
  );
}

/** The next node, drawn where it will stand. A click adds it with its lines. */
export function NextNodeGhost({ spec, at, onAdd }: { spec: NodeDescription; at: Point; onAdd: () => void }) {
  return (
    <OnCanvas at={at}>
      <button
        type="button"
        aria-label={t('Add {0}', spec.title)}
        onClick={onAdd}
        className="eb-art-play eb-art-host flex cursor-pointer flex-col gap-[3px] rounded-xl border-2 border-dashed border-primary-500 bg-primary-500/[.07] px-3 py-2.5 text-left"
        style={{ width: NODE_WIDTH, minHeight: nodeHeight(spec) }}
      >
        <span className="flex justify-between text-[11px] leading-[14px] font-bold tracking-[.04em] uppercase" style={{ color: nodeTag(spec.category).colour }}>
          {nodeTag(spec.category).label}
          <span className="text-link">+ {t('add')}</span>
        </span>
        <span className="text-[13px] leading-[18px] font-semibold text-strong">{spec.title}</span>
        <NodePicture type={spec.type} className="my-0.5" />
        <span className="text-xs leading-[1.35] text-ink-soft">{nodeSay(spec.type)}</span>
      </button>
    </OnCanvas>
  );
}

/** A round button in the middle of each line: x takes it away, + makes a suggested one real. */
export function LineButtons({ kind, lines, nodes, onPick }: { kind: 'cut' | 'accept'; lines: StudioEdge[]; nodes: StudioNode[]; onPick: (line: StudioEdge) => void }) {
  const node = (id: string) => nodes.find((item) => item.id === id);
  const at = (id: string, side: 'inputs' | 'outputs', port: string | null | undefined): Point | null => {
    const found = node(id);
    if (!found) return null;
    const index = found.data.spec[side].findIndex((item) => item.name === port);
    return { x: found.position.x + (side === 'outputs' ? NODE_WIDTH : 0), y: found.position.y + portTop(Math.max(0, index)) };
  };
  const cut = kind === 'cut';
  return lines.map((line) => {
    const from = at(line.source, 'outputs', line.sourceHandle);
    const to = at(line.target, 'inputs', line.targetHandle);
    if (!from || !to) return null;
    const label = cut ? t('Remove the line {0}', line.id) : t('Connect {0} to {1}', node(line.source)!.data.spec.title, node(line.target)!.data.spec.title);
    return (
      <OnCanvas key={line.id} at={{ x: (from.x + to.x) / 2 - 12, y: (from.y + to.y) / 2 - 12 }}>
        <button
          type="button"
          aria-label={label}
          title={cut ? t('Remove this line') : label}
          onClick={() => onPick(line)}
          className={cn('grid size-6 cursor-pointer place-items-center rounded-full border bg-canvas', cut ? 'border-line-strong text-ink-soft hover:border-fail-bar hover:text-fail' : 'border-primary-500 text-link hover:bg-amber-soft')}
        >
          {cut ? <X aria-hidden className="size-3" /> : <Plus aria-hidden className="size-3.5" />}
        </button>
      </OnCanvas>
    );
  });
}

/** Why a line was refused, next to the place, with the step that makes it work. */
export function RefusedLine({ refusal, at, onBridge, onReplace, onClose }: { refusal: Refusal; at: Point; onBridge: (spec: NodeDescription) => void; onReplace: (link: Link) => void; onClose: () => void }) {
  const { bridge, replaces, link } = refusal;
  return (
    <div role="alert" className={cn(POP, 'flex w-[280px] flex-col gap-2.5 border-fail-bar px-3.5 py-3')} style={{ left: at.x, top: at.y }}>
      <span className="text-[13px] leading-[1.45] text-fail">{refusal.reason}</span>
      <span className="flex flex-wrap gap-1.5">
        {bridge && (
          <Button size="sm" variant="primary" onClick={() => onBridge(bridge)}>
            {t('Put {0} between', bridge.title)}
          </Button>
        )}
        {replaces && (
          <Button size="sm" variant="primary" onClick={() => onReplace(link)}>
            {t('Replace it')}
          </Button>
        )}
        <Button size="sm" onClick={onClose}>
          {t('Close')}
        </Button>
      </span>
    </div>
  );
}

/** A line that ended on the empty canvas: the nodes that fit there. */
export function PortMenu({ port, options, at, onPick, onClose }: { port: string; options: NodeDescription[]; at: Point; onPick: (spec: NodeDescription) => void; onClose: () => void }) {
  return (
    <div role="menu" aria-label={t('Connect to')} className={cn(POP, 'flex w-[220px] flex-col gap-1 border-line-strong p-2')} style={{ left: at.x, top: at.y }}>
      <span className="flex items-center justify-between px-2 py-1 text-xs text-ink-muted">
        <span>
          {t('Connect')} <span className="font-mono text-ink">{port}</span>
        </span>
        <button type="button" aria-label={t('Close')} onClick={onClose} className="grid size-5 place-items-center rounded hover:text-ink">
          <X aria-hidden className="size-3.5" />
        </button>
      </span>
      {options.length === 0 && <span className="px-2 pb-1 text-xs text-ink-muted">{t('No node fits here.')}</span>}
      {options.slice(0, 6).map((spec, index) => (
        <button key={spec.type} type="button" role="menuitem" aria-label={t('Add {0}', spec.title)} onClick={() => onPick(spec)} className="flex min-h-[38px] items-center gap-2 rounded-lg px-2.5 text-left text-[13px] text-ink hover:bg-raised ">
          <span aria-hidden className="size-2 rounded-full" style={{ background: nodeTag(spec.category).colour }} />
          <span className="flex-1">{spec.title}</span>
          {index === 0 && <span className="text-[11px] text-link">{t('suggested')}</span>}
          <Plus aria-hidden className="size-3.5 text-link" />
        </button>
      ))}
    </div>
  );
}
