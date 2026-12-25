import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../api/queries';
import type { Team } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, CardHeader, ErrorState, Spinner } from '../components/ui';
import { cn } from '../lib/utils';
import { ProjectTable } from '../projects/ProjectTable';
import { ProjectActivityCard, ProjectMembersCard } from '../projects/ProjectTeamCards';
import { t } from '../i18n';

/** The projects of a team; the chosen one shows its people and activity. */
export function TeamProjects({ team }: { team: Team }) {
  const access = useAccess();
  const projects = useProjects();
  const [open, setOpen] = useState<string | null>(null);
  if (projects.error) return <ErrorState error={projects.error} />;
  if (projects.isPending) return <Spinner />;
  const list = projects.data.filter((project) => project.team === team.slug);
  const chosen = list.find((project) => project.slug === open) ?? list.find((project) => project.member);
  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader
          title={t('Projects')}
          actions={
            access?.can('project.write', team.slug) && (
              <Link to={`/projects?new=1&team=${team.slug}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
                <Plus aria-hidden className="size-4" /> {t('New project')}
              </Link>
            )
          }
        />
        {list.length === 0 ? (
          <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('This team has no project.')}</p>
        ) : (
          <ProjectTable label={t('Projects of {0}', team.name)} projects={list} chosen={chosen?.slug ?? null} onChoose={setOpen} />
        )}
      </Card>
      {chosen && (
        <div key={chosen.slug} className="flex flex-col gap-3.5">
          <ProjectMembersCard project={chosen} />
          <ProjectActivityCard project={chosen} />
        </div>
      )}
    </>
  );
}
