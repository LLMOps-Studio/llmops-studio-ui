import { Check, ChevronsUpDown, Layers, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../api/queries';
import { cn } from '../lib/utils';
import { useProjectChoice } from './ProjectContext';
import { ProjectSelection } from './selection';

/** The project of every page, in the header: search, "All projects", new project. */
export function ProjectPicker() {
  const { selected, select } = useProjectChoice();
  const projects = useProjects();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !panel.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const all = selected === ProjectSelection.ALL;
  const current = projects.data?.find((project) => project.slug === selected);
  const label = all ? 'All projects' : (current?.name ?? selected ?? 'No project');
  const term = search.trim().toLowerCase();
  // A project without a role of the user shows on the Projects page only.
  const shown = (projects.data ?? [])
    .filter((project) => project.member)
    .filter((project) => !term || `${project.name} ${project.slug}`.toLowerCase().includes(term))
    .sort((a, b) => Number(b.slug === term) - Number(a.slug === term));
  const choose = (project: string) => {
    select(project);
    setOpen(false);
    setSearch('');
  };

  return (
    <div ref={panel} className="relative mr-auto">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Project: ${label}`}
        className="flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink hover:bg-raised"
      >
        <Layers aria-hidden className="size-4 text-ink-muted" />
        <span className="max-w-56 truncate">{label}</span>
        {current?.kind === 'team' && <span className="text-xs text-ink-muted">team {current.team}</span>}
        <ChevronsUpDown aria-hidden className="size-4 text-ink-muted" />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-1 w-80 rounded-lg border border-line-strong bg-surface p-2 shadow-lg">
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="mb-2 h-8 w-full rounded-md border border-line bg-canvas px-2 text-sm text-ink outline-none focus:border-primary-500"
          />
          <ul role="listbox" aria-label="Projects" className="max-h-72 overflow-y-auto">
            {shown.map((project) => (
              <li key={project.slug}>
                <button
                  type="button"
                  role="option"
                  aria-selected={project.slug === selected}
                  onClick={() => choose(project.slug)}
                  className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-raised', project.slug === selected && 'text-primary-300')}
                >
                  <Check aria-hidden className={cn('size-4', project.slug !== selected && 'invisible')} />
                  <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  <span className="text-xs text-ink-muted">{project.kind === 'team' ? `team ${project.team}` : 'personal'}</span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-ink-muted">No project matches.</li>}
          </ul>
          <div className="mt-2 border-t border-line pt-2">
            <button
              type="button"
              role="option"
              aria-selected={all}
              onClick={() => choose(ProjectSelection.ALL)}
              className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-raised', all && 'text-primary-300')}
            >
              <Check aria-hidden className={cn('size-4', !all && 'invisible')} />
              All projects
            </button>
            <Link
              to={`/projects?new=1&${ProjectSelection.PARAM}=${encodeURIComponent(selected ?? '')}`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-raised"
            >
              <Plus aria-hidden className="size-4" /> New project
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
