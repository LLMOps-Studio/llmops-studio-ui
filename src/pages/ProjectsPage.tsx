import { Archive, ArchiveRestore, Gauge, History, Pencil, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useCreateProject, useProjectQuota, useProjects, useTeams, useUpdateProject } from '../api/queries';
import type { Project } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Modal, PageHeader, Progress, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { Page } from '../layout/AppShell';
import { useProjectChoice } from '../projects/ProjectContext';
import { ProjectQuotaCard } from '../projects/ProjectQuotaCard';
import { ProjectActivityCard, ProjectMembersCard } from '../projects/ProjectTeamCards';
import { t } from '../i18n';

const SLUG = '[a-z0-9][a-z0-9-]*';

type Panel = 'members' | 'activity' | 'quota';

/** Personal projects of the user and the projects of the user's teams, as cards (canvas: Projects). */
export function ProjectsPage() {
  const [params] = useSearchParams();
  const [showArchived, setShowArchived] = useState(false);
  const [open, setOpen] = useState<{ slug: string; panel: Panel } | null>(null);
  const projects = useProjects(showArchived);
  const toggle = (slug: string, panel: Panel) => setOpen(open?.slug === slug && open.panel === panel ? null : { slug, panel });
  const opened = projects.data?.find((project) => project.slug === open?.slug);

  return (
    <Page>
      <PageHeader
        title={t('Projects')}
        description={t('Your role in each project, its members and its model use today. A personal project is yours only; in a team project each member has a project role.')}
        actions={
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="accent-[#f59e0b]" />
            {t('Show archived projects')}
          </label>
        }
      />
      <NewProject open={params.get('new') === '1'} />
      {projects.error ? (
        <ErrorState error={projects.error} />
      ) : projects.isPending ? (
        <Spinner />
      ) : projects.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No projects.')} />
        </Card>
      ) : (
        <ul aria-label={t('Projects')} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.data.map((project) => (
            <ProjectCard key={project.slug} project={project} panel={open?.slug === project.slug ? open.panel : null} onToggle={(panel) => toggle(project.slug, panel)} />
          ))}
        </ul>
      )}
      {opened && open && (
        <Modal bare wide title={t('{0} of {1}', open.panel === 'members' ? 'Members' : open.panel === 'quota' ? 'Model use' : 'Activity', opened.name)} onClose={() => setOpen(null)}>
          {open.panel === 'members' ? <ProjectMembersCard project={opened} /> : open.panel === 'quota' ? <ProjectQuotaCard project={opened} /> : <ProjectActivityCard project={opened} />}
        </Modal>
      )}
    </Page>
  );
}

const AVATAR = ['bg-[#fcd34d]', 'bg-[#a5b4fc]', 'bg-[#86efac]', 'bg-[#fda4af]'];
const LEADS = ['lead', 'owner'];

function ProjectCard({ project, panel, onToggle }: { project: Project; panel: Panel | null; onToggle: (panel: Panel) => void }) {
  const access = useAccess();
  const { selected, select } = useProjectChoice();
  const teams = useTeams();
  const update = useUpdateProject();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const canEdit = access?.canIn('project.write', project.team ?? null, project.slug) ?? false;
  const fail = (error: Error) => toast(error.message, 'error');
  const members = project.kind === 'team' ? Object.keys(teams.data?.find((team) => team.slug === project.team)?.members ?? {}) : [project.owner ?? ''];
  const role = project.kind === 'personal' ? 'owner' : (project.role ?? 'name only');

  const save = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ slug: project.slug, name, description }, { onSuccess: () => setEditing(false), onError: fail });
  };
  const archive = () =>
    update.mutate(
      { slug: project.slug, archived: !project.archived },
      {
        onSuccess: () => toast(project.archived ? t('{0} is back.', project.name) : t('{0} is archived.', project.name), 'success'),
        onError: fail,
      },
    );
  const icon = (label: string, on: boolean, click: () => void, children: React.ReactNode) => (
    <Button size="sm" variant="ghost" onClick={click} aria-label={label} aria-expanded={on} className={cn(on && 'bg-raised text-ink')}>
      {children}
    </Button>
  );

  return (
    <li
      className={cn(
        'eb-enter flex flex-col gap-3 rounded-2xl border bg-surface p-[18px] backdrop-blur-sm transition',
        selected === project.slug ? 'border-primary-500' : 'border-line hover:border-line-strong',
        project.archived && 'opacity-70',
      )}
    >
      {editing && (
        <Modal title={t('Edit {0}', project.name)} onClose={() => setEditing(false)}>
          <form onSubmit={save} className="grid gap-4">
            <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value)} />
            <TextField label={t('Description')} value={description} onChange={(event) => setDescription(event.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                {t('Cancel')}
              </Button>
              <Button type="submit" variant="primary" busy={update.isPending}>
                {t('Save')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <button
            type="button"
            onClick={() => select(project.slug)}
            className="truncate text-left text-base font-semibold text-strong hover:text-link disabled:hover:text-strong"
            disabled={project.archived || !project.member}
          >
            {project.name}
          </button>
          <span className="text-xs text-ink-muted">
            {project.kind === 'team' ? t('team {0}', project.team) : t('{0} (personal)', project.owner)} · <Mono className="text-xs">{project.slug}</Mono>
            {project.archived && t(' · archived')}
          </span>
        </div>
        <span className="flex-1" />
        <span className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold whitespace-nowrap', LEADS.includes(role) ? 'bg-amber-soft text-link' : 'bg-well text-ink-muted')}>{role}</span>
      </div>
      {project.description && <p className="text-xs text-ink-muted">{project.description}</p>}
      <div className="flex items-center">
        {members.slice(0, 5).map((member, index) => (
          <span
            key={member}
            title={member}
            className={cn('-mr-1.5 grid size-7 place-items-center rounded-full border-2 border-[var(--eb-pop)] text-[10px] font-bold text-[#1e1b4b] uppercase', AVATAR[index % AVATAR.length])}
          >
            {member.slice(0, 2)}
          </span>
        ))}
        <span className="ml-3.5 text-xs text-ink-muted">{project.kind === 'personal' ? t('only you') : t('{0} member{1}', members.length, members.length === 1 ? '' : 's')}</span>
      </div>
      {project.member ? <QuotaLine project={project} /> : <p className="text-xs text-warn">{t('You have no role in this project. Ask a project lead to add you.')}</p>}
      <span className="text-xs text-ink-muted">
        {project.counts.agents} {t('agents ·')} {project.counts.datasets} {t('datasets ·')} {project.counts.corpora} {t('corpora ·')} {project.counts.prompts} {t('prompts ·')} {project.counts.workflows} {t('workflows')}
      </span>
      <div className="mt-auto flex justify-end gap-1 border-t border-line pt-2">
        {project.member && icon(`Model use of ${project.name}`, panel === 'quota', () => onToggle('quota'), <Gauge aria-hidden className="size-4" />)}
        {project.kind === 'team' && project.member && (
          <>
            {icon(`Members of ${project.name}`, panel === 'members', () => onToggle('members'), <Users aria-hidden className="size-4" />)}
            {icon(`Activity of ${project.name}`, panel === 'activity', () => onToggle('activity'), <History aria-hidden className="size-4" />)}
          </>
        )}
        {canEdit && (
          <>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={t('Edit {0}', project.name)}>
              <Pencil aria-hidden className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={archive} busy={update.isPending} aria-label={project.archived ? t('Restore {0}', project.name) : t('Archive {0}', project.name)}>
              {project.archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** "Model requests today" with a bar to the daily limit (canvas: Projects). */
function QuotaLine({ project }: { project: Project }) {
  const quota = useProjectQuota(project.slug);
  if (!quota.data) return <div className="h-[34px]" />;
  const { requests_today: used, requests_per_day: limit } = quota.data;
  const share = limit ? used / limit : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs text-ink-muted">
        <span>{t('Model requests today')}</span>
        <span className="text-ink">{limit ? t('{0} of {1}', used.toLocaleString(), limit.toLocaleString()) : t('{0} · no limit', used.toLocaleString())}</span>
      </div>
      <Progress value={limit ? share : 0} tone={share >= 0.9 ? 'fail' : 'amber'} label={t('Model requests today of {0}', project.name)} />
    </div>
  );
}

/** A personal project, or a project of a team where the user may write. */
function NewProject({ open }: { open: boolean }) {
  const access = useAccess();
  const teams = useTeams();
  const create = useCreateProject();
  const { select } = useProjectChoice();
  const toast = useToast();
  const [shown, setShown] = useState(open);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [team, setTeam] = useState('');
  const teamChoices = (teams.data ?? []).filter((item) => access?.can('project.write', item.slug));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(
      { slug, name, description, team: team || null },
      {
        onSuccess: (project) => {
          toast(t('Project {0} created.', project.name), 'success');
          setShown(false);
          setSlug('');
          setName('');
          setDescription('');
          select(project.slug);
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  return (
    <div>
      <Button variant="primary" onClick={() => setShown(true)}>
        {t('New project')}
      </Button>
      {shown && (
        <Modal title={t('New project')} onClose={() => setShown(false)}>
          <form onSubmit={submit} className="grid gap-4">
            <TextField label={t('Slug')} required pattern={SLUG} value={slug} onChange={(event) => setSlug(event.target.value)} hint={t('In links and in version refs.')} />
            <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value)} />
            <SelectField label={t('Owner')} value={team} onChange={(event) => setTeam(event.target.value)}>
              <option value="">{t('Me (personal)')}</option>
              {teamChoices.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {t('team')} {item.slug}
                </option>
              ))}
            </SelectField>
            <TextField label={t('Description')} value={description} onChange={(event) => setDescription(event.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShown(false)}>
                {t('Cancel')}
              </Button>
              <Button type="submit" variant="primary" busy={create.isPending}>
                {t('Create')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
