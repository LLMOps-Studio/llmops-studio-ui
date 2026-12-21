import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../components/ui';
import { nodeTag } from './nodeTag';
import type { NodeDescription } from '../api/types';
import { useInstalledLabs } from '../labs/installed';
import { t } from '../i18n';

export const DRAG_TYPE = 'application/x-studio-node';

/** "+ Node" in the Studio header: the palette in a popover (canvas: Studio). */
export function NodeMenu({ specs, onAdd }: { specs: NodeDescription[]; onAdd: (type: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <div ref={box} className="relative" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <Button className="min-h-[38px]" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Plus aria-hidden className="size-4" /> {t('Node')}
      </Button>
      {open && (
        <div role="dialog" aria-label={t('Add a node')} className="eb-pop absolute top-full right-0 z-30 mt-2 flex h-[480px] w-72 flex-col overflow-hidden rounded-xl border border-line-strong bg-pop shadow-[0_12px_32px_rgba(2,6,23,.35)]">
          <Palette
            specs={specs}
            onAdd={(type) => {
              onAdd(type);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Node types from GET /nodes, by category. Click or drag to add. */
export function Palette({ specs, onAdd }: { specs: NodeDescription[]; onAdd: (type: string) => void }) {
  const [query, setQuery] = useState('');
  const labs = useInstalledLabs();
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const shown = specs.filter(
      (spec) => labs.isInstalled(spec.lab) && (!needle || `${spec.title} ${spec.type} ${spec.description}`.toLowerCase().includes(needle)),
    );
    const map = new Map<string, NodeDescription[]>();
    for (const spec of shown) map.set(spec.category, [...(map.get(spec.category) ?? []), spec]);
    return [...map.entries()];
  }, [specs, query, labs]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-3">
        <label className="flex items-center gap-2 rounded-lg border border-line-strong bg-well px-2">
          <Search aria-hidden className="size-3.5 text-ink-muted" />
          <input
            aria-label={t('Search nodes')}
            placeholder={t('Search nodes')}
            autoFocus
            className="h-8 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {groups.map(([category, items]) => (
          <section key={category} className="mb-4">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase" style={{ color: nodeTag(category).colour }}>
              <span aria-hidden className="size-2 rounded-full" style={{ background: nodeTag(category).colour }} />
              {nodeTag(category).label}
            </h3>
            <ul className="space-y-1">
              {items.map((spec) => (
                <li key={spec.type}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(DRAG_TYPE, spec.type);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => onAdd(spec.type)}
                    title={spec.description}
                    className="w-full cursor-grab rounded-md border border-line px-2.5 py-1.5 text-left hover:border-line-strong hover:bg-raised"
                  >
                    <span className="block text-sm text-ink">{spec.title}</span>
                    <span className="block truncate text-[11px] text-ink-muted">{spec.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-[11px] text-ink-muted">{t('Drag a node onto the canvas, or click it.')}</p>
      </div>
    </div>
  );
}
