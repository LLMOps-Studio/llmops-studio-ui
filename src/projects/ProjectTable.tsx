import { Archive, ArchiveRestore, Gauge, History, Pencil, Users } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useProjectQuota, useTeams, useUpdateProject } from '../api/queries';
import type { Project } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Modal, Mono, Progress, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { ProjectQuotaCard } from './ProjectQuotaCard';
import { ProjectActivityCard, ProjectMembersCard } from './ProjectTeamCards';

type Panel = 'members' | 'activity' | 'quota';

interface ProjectTableProps {
  label: string;
  projects: Project[];
  chosen: string | null;
  onChoose: (slug: string) => void;
}

/** One line per project: its people, what is in it and its model use today. */
export function ProjectTable({ label, projects, chosen, onChoose }: ProjectTableProps) {
  const [open, setOpen] = useState<{ slug: string; panel: Panel } | null>(null);
  const opened = projects.find((project) => project.slug === open?.slug);
  return (
    <>
      <Table aria-label={label}>
        <thead>
          <tr>
            <Th>{t('Project')}</Th>
            <Th>{t('Your role')}</Th>
            <Th>{t('People')}</Th>
            <Th>{t('In it')}</Th>
            <Th className="min-w-44">{t('Model requests today')}</Th>
            <Th>
              <span className="sr-only">{t('Actions')}</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <ProjectRow key={project.slug} project={project} chosen={project.slug === chosen} onChoose={() => onChoose(project.slug)} onOpen={(panel) => setOpen({ slug: project.slug, panel })} />
          ))}
        </tbody>
      </Table>
      {opened && open && (
        <Modal bare wide title={t('{0} of {1}', open.panel === 'members' ? t('Members') : open.panel === 'quota' ? t('Model use') : t('Activity'), opened.name)} onClose={() => setOpen(null)}>
          {open.panel === 'members' ? <ProjectMembersCard project={opened} /> : open.panel === 'quota' ? <ProjectQuotaCard project={opened} /> : <ProjectActivityCard project={opened} />}
        </Modal>
      )}
    </>
  );
}

function ProjectRow({ project, chosen, onChoose, onOpen }: { project: Project; chosen: boolean; onChoose: () => void; onOpen: (panel: Panel) => void }) {
  const access = useAccess();
  const teams = useTeams();
  const update = useUpdateProject();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const canEdit = access?.canIn('project.write', project.team ?? null, project.slug) ?? false;
  const personal = project.kind === 'personal';
  const members = personal ? [project.owner ?? ''] : Object.keys(teams.data?.find((team) => team.slug === project.team)?.members ?? {});
  const role = personal ? 'owner' : (project.role ?? t('name only'));
  const { agents, datasets, corpora, prompts, workflows } = project.counts;
  const inside = [
    [agents, t('agents')],
    [datasets, t('datasets')],
    [corpora, t('corpora')],
    [prompts, t('prompts')],
    [workflows, t('workflows')],
  ].filter(([count]) => count);
  const archive = () =>
    update.mutate(
      { slug: project.slug, archived: !project.archived },
      {
        onSuccess: () => toast(project.archived ? t('{0} is back.', project.name) : t('{0} is archived.', project.name), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <tr className={cn(chosen && 'bg-amber-soft/45', project.archived && 'opacity-70')}>
      <Td className="min-w-52">
        <button type="button" onClick={onChoose} disabled={project.archived || !project.member} className="text-left font-semibold text-strong hover:text-link disabled:hover:text-strong">
          {project.name}
        </button>
        <span className="block text-xs text-ink-muted">
          {personal ? t('{0} (personal)', project.owner) : t('team {0}', project.team)} · <Mono className="text-xs">{project.slug}</Mono>
          {project.archived && t(' · archived')}
        </span>
        {project.description && <span className="block text-xs text-ink-muted">{project.description}</span>}
        {editing && <EditProject project={project} onClose={() => setEditing(false)} />}
      </Td>
      <Td className={cn(['lead', 'owner'].includes(role) && 'text-link')}>{role}</Td>
      <Td title={members.join(', ')}>{members.length}</Td>
      <Td className="text-xs text-ink-muted">
        {inside.length ? inside.map(([count, name]) => `${count} ${name}`).join(' · ') : t('empty')}
      </Td>
      <Td>{project.member ? <Use project={project} /> : <span className="text-xs text-warn">{t('You have no role in this project. Ask a project lead to add you.')}</span>}</Td>
      <Td>
        <span className="flex justify-end">
          {project.member && (
            <Icon label={t('Model use of {0}', project.name)} onClick={() => onOpen('quota')}>
              <Gauge aria-hidden className="size-4" />
            </Icon>
          )}
          {!personal && project.member && (
            <>
              <Icon label={t('Members of {0}', project.name)} onClick={() => onOpen('members')}>
                <Users aria-hidden className="size-4" />
              </Icon>
              <Icon label={t('Activity of {0}', project.name)} onClick={() => onOpen('activity')}>
                <History aria-hidden className="size-4" />
              </Icon>
            </>
          )}
          {canEdit && (
            <>
              <Icon label={t('Edit {0}', project.name)} onClick={() => setEditing(true)}>
                <Pencil aria-hidden className="size-4" />
              </Icon>
              <Icon label={project.archived ? t('Restore {0}', project.name) : t('Archive {0}', project.name)} busy={update.isPending} onClick={archive}>
                {project.archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
              </Icon>
            </>
          )}
        </span>
      </Td>
    </tr>
  );
}

function Icon({ label, busy, onClick, children }: { label: string; busy?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button size="sm" variant="ghost" busy={busy} onClick={onClick} aria-label={label} title={label}>
      {children}
    </Button>
  );
}

function EditProject({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject();
  const toast = useToast();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const save = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ slug: project.slug, name, description }, { onSuccess: onClose, onError: (error) => toast(error.message, 'error') });
  };
  return (
    <Modal title={t('Edit {0}', project.name)} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value)} />
        <TextField label={t('Description')} value={description} onChange={(event) => setDescription(event.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" variant="primary" busy={update.isPending}>
            {t('Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** The model requests of today with a bar to the daily limit. */
function Use({ project }: { project: Project }) {
  const quota = useProjectQuota(project.slug);
  if (!quota.data) return null;
  const { requests_today: used, requests_per_day: limit } = quota.data;
  const share = limit ? used / limit : 0;
  return (
    <span className="flex flex-col gap-1.5 text-xs">
      {limit ? t('{0} of {1}', used.toLocaleString(), limit.toLocaleString()) : t('{0} · no limit', used.toLocaleString())}
      {limit ? <Progress value={share} tone={share >= 0.9 ? 'fail' : 'amber'} label={t('Model requests today of {0}', project.name)} /> : null}
    </span>
  );
}
