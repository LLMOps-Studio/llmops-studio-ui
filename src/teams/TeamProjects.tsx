import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../api/queries';
import type { Team } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, ErrorState, Mono, Spinner } from '../components/ui';
import { cn } from '../lib/utils';
import { ProjectMembersCard } from '../projects/ProjectTeamCards';
import { t } from '../i18n';

/** The projects of a team, each with its own members and roles. */
export function TeamProjects({ team }: { team: Team }) {
  const access = useAccess();
  const projects = useProjects();
  const [open, setOpen] = useState<string | null>(null);
  if (projects.error) return <ErrorState error={projects.error} />;
  if (projects.isPending) return <Spinner />;
  const list = projects.data.filter((project) => project.team === team.slug);
  return (
    <>
      {access?.can('project.write', team.slug) && (
        <Link to="/projects?new=1" className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary, 'self-end')}>
          <Plus aria-hidden className="size-4" /> {t('New project')}
        </Link>
      )}
      {list.length === 0 && <p className="text-[13px] text-ink-muted">{t('This team has no project.')}</p>}
      <ul aria-label={t('Projects of {0}', team.name)} className="flex flex-col gap-2">
        {list.map((project) => (
          <li key={project.slug} className="flex flex-col gap-3 rounded-[10px] bg-well px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex min-w-48 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold text-strong">{project.name}</span>
                <span className="text-xs text-ink-muted">
                  <Mono className="text-xs">{project.slug}</Mono> · {project.counts.agents} {t('agents')}
                </span>
              </span>
              <span className="text-xs text-ink-muted">{project.role ? t('you: {0}', project.role) : t('name only')}</span>
              {project.member && (
                <Button size="sm" variant="ghost" aria-expanded={open === project.slug} onClick={() => setOpen(open === project.slug ? null : project.slug)}>
                  {t('Members of {0}', project.name)}
                </Button>
              )}
            </div>
            {open === project.slug && <ProjectMembersCard project={project} />}
          </li>
        ))}
      </ul>
    </>
  );
}
