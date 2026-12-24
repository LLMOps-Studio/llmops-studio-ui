import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { NodeDescription } from '../api/types';
import { t } from '../i18n';
import { useInstalledLabs } from '../labs/installed';
import { cn } from '../lib/utils';
import { nodeSay } from './nodeArt';
import { NodePicture } from './NodePicture';
import { stageOf, STAGES, type StageKey } from './stages';

export const DRAG_TYPE = 'application/x-studio-node';

interface NodeShelfProps {
  specs: NodeDescription[];
  stage: StageKey;
  onStage: (stage: StageKey) => void;
  /** The node type that the workflow needs next. */
  wanted?: string;
  onAdd: (type: string) => void;
  onClose: () => void;
}

/** The node types by stage, each with its picture. Click or drag to add. */
export function NodeShelf({ specs, stage, onStage, wanted, onAdd, onClose }: NodeShelfProps) {
  const [query, setQuery] = useState('');
  const labs = useInstalledLabs();
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return specs.filter((spec) => labs.isInstalled(spec.lab) && (needle ? `${spec.title} ${spec.type} ${spec.description}`.toLowerCase().includes(needle) : stageOf(spec) === stage));
  }, [specs, labs, query, stage]);
  return (
    <div
      role="dialog"
      aria-label={t('Add a node')}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="eb-pop absolute bottom-[74px] left-4 z-20 flex max-h-[calc(100%-130px)] w-[640px] max-w-[calc(100%-2rem)] flex-col gap-3 rounded-[14px] border border-line-strong bg-pop p-3.5 shadow-[0_12px_32px_rgba(2,6,23,.45)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label={t('Stage')} className="flex flex-wrap gap-1">
          {STAGES.map(({ key, name }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={!query && key === stage}
              onClick={() => {
                setQuery('');
                onStage(key);
              }}
              className={cn('min-h-9 rounded-lg px-3.5 text-[13px] font-semibold', !query && key === stage ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink')}
            >
              {name}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 rounded-lg border border-line-strong bg-well px-2">
          <Search aria-hidden className="size-3.5 text-ink-muted" />
          <input aria-label={t('Search nodes')} placeholder={t('Search nodes')} value={query} onChange={(event) => setQuery(event.target.value)} className="h-8 w-36 bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none" />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
        {shown.map((spec) => (
          <button
            key={spec.type}
            type="button"
            draggable
            title={spec.description}
            onDragStart={(event) => {
              event.dataTransfer.setData(DRAG_TYPE, spec.type);
              event.dataTransfer.effectAllowed = 'move';
            }}
            onClick={() => onAdd(spec.type)}
            className={cn('eb-art-host flex cursor-pointer flex-col gap-2 rounded-xl border bg-canvas/50 p-3 text-left hover:border-ink-muted', wanted === spec.type ? 'border-primary-500' : 'border-line-strong')}
          >
            <span className="text-[13px] font-semibold text-strong">{spec.title}</span>
            <NodePicture type={spec.type} />
            <span className="text-xs leading-[1.4] text-ink-soft">{nodeSay(spec.type) || spec.description}</span>
          </button>
        ))}
        {shown.length === 0 && <p className="text-[13px] text-ink-muted">{t('No node matches.')}</p>}
      </div>
    </div>
  );
}
