import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { NodeDescription } from '../api/types';
import { useInstalledLabs } from '../labs/installed';

export const DRAG_TYPE = 'application/x-studio-node';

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
    <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-surface">
      <div className="border-b border-line p-3">
        <label className="flex items-center gap-2 rounded-md border border-line-strong bg-canvas px-2">
          <Search aria-hidden className="size-3.5 text-ink-muted" />
          <input
            aria-label="Search nodes"
            placeholder="Search nodes"
            className="h-8 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {groups.map(([category, items]) => (
          <section key={category} className="mb-4">
            <h3 className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">{category}</h3>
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
        <p className="text-[11px] text-ink-muted">The palette comes from GET /api/v1/nodes.</p>
      </div>
    </aside>
  );
}
