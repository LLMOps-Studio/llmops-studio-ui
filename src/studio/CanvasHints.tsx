import { Cable, ListTree, Plus, Unplug, X } from 'lucide-react';
import type { NodeDescription } from '../api/types';
import { Button } from '../components/ui';
import { t } from '../i18n';
import type { Link, Refusal } from './Wiring';

const SHOWN = 4;
const BOX = 'eb-pop absolute bottom-3 left-1/2 z-10 flex max-w-[calc(100%-7rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border bg-pop px-3 py-2 text-[13px] shadow-[0_8px_24px_rgba(2,6,23,.3)]';

interface NextNodesProps {
  title: string;
  options: NodeDescription[];
  onAdd: (spec: NodeDescription) => void;
  /** Lines to nodes that are on the canvas already. */
  links?: { link: Link; label: string }[];
  onLink?: (link: Link) => void;
  onClose?: () => void;
}

/** The nodes that fit after the chosen one, as buttons on the canvas. */
export function NextNodes({ title, options, onAdd, links = [], onLink, onClose }: NextNodesProps) {
  if (options.length === 0 && links.length === 0) return null;
  return (
    <div role="group" aria-label={title} className={`${BOX} border-line-strong`}>
      <span className="text-xs text-ink-muted">{title}</span>
      {links.slice(0, SHOWN).map(({ link, label }) => (
        <Button key={`${link.sourcePort}-${link.target}-${link.targetPort}`} size="sm" variant="primary" onClick={() => onLink?.(link)}>
          <Cable aria-hidden className="size-3.5" /> {t('Connect to {0}', label)}
        </Button>
      ))}
      {options.slice(0, Math.max(0, SHOWN - links.length)).map((spec) => (
        <Button key={spec.type} size="sm" title={spec.description} aria-label={t('Add {0}', spec.title)} onClick={() => onAdd(spec)}>
          <Plus aria-hidden className="size-3.5" /> {spec.title}
        </Button>
      ))}
      {onClose && <CloseButton onClose={onClose} />}
    </div>
  );
}

/** Why a line was refused, with the node that solves it. */
export function RefusedLine({ refusal, onBridge, onClose }: { refusal: Refusal; onBridge: (spec: NodeDescription) => void; onClose: () => void }) {
  const { bridge } = refusal;
  return (
    <div role="alert" className={`${BOX} border-fail-bar`}>
      <Unplug aria-hidden className="size-4 text-fail" />
      <span className="text-ink">{refusal.reason}</span>
      {bridge && (
        <Button size="sm" variant="primary" onClick={() => onBridge(bridge)}>
          <Plus aria-hidden className="size-3.5" /> {t('Put {0} between', bridge.title)}
        </Button>
      )}
      <CloseButton onClose={onClose} />
    </div>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" aria-label={t('Close')} onClick={onClose} className="grid size-7 place-items-center rounded-md text-ink-muted hover:bg-raised hover:text-ink">
      <X aria-hidden className="size-4" />
    </button>
  );
}

/** What an empty canvas offers. */
export function EmptyCanvas({ onStart, canStart }: { onStart: () => void; canStart: boolean }) {
  return (
    <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 text-center">
      {canStart && (
        <Button variant="primary" onClick={onStart}>
          <ListTree aria-hidden className="size-4" /> {t('Start with a gate')}
        </Button>
      )}
      <p className="text-sm text-ink-muted">{t('Add a node with + Node, or import a workflow YAML file.')}</p>
    </div>
  );
}
