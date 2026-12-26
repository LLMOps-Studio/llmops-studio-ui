import { Check, ChevronDown, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../api/queries';
import { cn } from '../lib/utils';
import { useProjectChoice } from './ProjectContext';
import { ProjectSelection } from './selection';
import { TokensLeft } from './TokensLeft';
import { t } from '../i18n';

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
    <div ref={panel} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('Project: {0}', label)}
        title={current?.kind === 'team' ? `${label} · ${t('team {0}', current.team)}` : label}
        className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-transparent px-3 text-[13px] text-ink transition-colors hover:bg-raised"
      >
        <span className="max-w-28 truncate">{label}</span>
        <ChevronDown aria-hidden className="size-3.5 text-ink-muted" />
      </button>
      {open && (
        <div className="eb-pop absolute right-0 z-50 mt-1 w-80 rounded-lg border border-line-strong bg-pop p-2 shadow-lg">
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Search projects')}
            aria-label={t('Search projects')}
            className="mb-2 h-8 w-full rounded-md border border-line bg-canvas px-2 text-sm text-ink outline-none focus:border-primary-500"
          />
          {!all && current && <TokensLeft everywhere project={current.slug} className="mb-1.5 w-full px-2" />}
          <ul role="listbox" aria-label={t('Projects')} className="max-h-72 overflow-y-auto">
            {shown.map((project) => (
              <li key={project.slug}>
                <button
                  type="button"
                  role="option"
                  aria-selected={project.slug === selected}
                  onClick={() => choose(project.slug)}
                  className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-raised', project.slug === selected && 'text-link')}
                >
                  <Check aria-hidden className={cn('size-4', project.slug !== selected && 'invisible')} />
                  <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  <span className="text-xs text-ink-muted">{project.kind === 'team' ? t('team {0}', project.team) : t('personal')}</span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-ink-muted">{t('No project matches.')}</li>}
          </ul>
          <div className="mt-2 border-t border-line pt-2">
            <button
              type="button"
              role="option"
              aria-selected={all}
              onClick={() => choose(ProjectSelection.ALL)}
              className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-raised', all && 'text-link')}
            >
              <Check aria-hidden className={cn('size-4', !all && 'invisible')} />
              {t('All projects')}
            </button>
            <Link
              to={`/projects?new=1&${ProjectSelection.PARAM}=${encodeURIComponent(selected ?? '')}`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-raised"
            >
              <Plus aria-hidden className="size-4" /> {t('New project')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
