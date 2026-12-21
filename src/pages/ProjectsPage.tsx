import { Archive, ArchiveRestore, Gauge, History, Pencil, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useCreateProject, useProjects, useTeams, useUpdateProject } from '../api/queries';
import type { Project } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { useProjectChoice } from '../projects/ProjectContext';
import { ProjectQuotaCard } from '../projects/ProjectQuotaCard';
import { ProjectActivityCard, ProjectMembersCard } from '../projects/ProjectTeamCards';

const SLUG = '[a-z0-9][a-z0-9-]*';

/** Personal projects of the user and the projects of the user's teams. */
export function ProjectsPage() {
  const [params] = useSearchParams();
  const [showArchived, setShowArchived] = useState(false);
  const projects = useProjects(showArchived);

  return (
    <Page>
      <PageHeader
        title="Projects"
        description="A project holds agents, datasets, prompts, workflows and runs. A personal project is yours only. In a team project, each member has a project role; a team lead leads every project of the team."
      />
      <NewProject open={params.get('new') === '1'} />
      <div className="mb-3 flex justify-end">
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
          Show archived projects
        </label>
      </div>
      {projects.error ? (
        <ErrorState error={projects.error} />
      ) : projects.isPending ? (
        <Spinner />
      ) : projects.data.length === 0 ? (
        <Card>
          <EmptyState title="No projects." />
        </Card>
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Project</Th>
                <Th>Owner</Th>
                <Th>Agents</Th>
                <Th>Datasets</Th>
                <Th>Corpora</Th>
                <Th>Prompts</Th>
                <Th>Workflows</Th>
                <Th>{''}</Th>
              </tr>
            </thead>
            <tbody>
              {projects.data.map((project) => (
                <ProjectRow key={project.slug} project={project} />
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </Page>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const access = useAccess();
  const { select } = useProjectChoice();
  const update = useUpdateProject();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [panel, setPanel] = useState<'members' | 'activity' | 'quota' | null>(null);
  const toggle = (next: 'members' | 'activity' | 'quota') => setPanel(panel === next ? null : next);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const canEdit = access?.canIn('project.write', project.team ?? null, project.slug) ?? false;
  const fail = (error: Error) => toast(error.message, 'error');

  const save = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ slug: project.slug, name, description }, { onSuccess: () => setEditing(false), onError: fail });
  };
  const archive = () =>
    update.mutate(
      { slug: project.slug, archived: !project.archived },
      { onSuccess: () => toast(project.archived ? `${project.name} is back.` : `${project.name} is archived.`, 'success'), onError: fail },
    );

  return (
    <>
      <tr className="align-top hover:bg-raised/50">
      <Td>
        {editing ? (
          <form onSubmit={save} className="grid gap-2">
            <TextField label="Name" required value={name} onChange={(event) => setName(event.target.value)} />
            <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
            <div className="flex gap-2">
              <Button type="submit" size="sm" variant="primary" busy={update.isPending}>
                Save
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <>
            <button type="button" onClick={() => select(project.slug)} className="text-left text-ink hover:text-primary-300" disabled={project.archived || !project.member}>
              {project.name}
            </button>{' '}
            <Mono className="text-ink-muted">{project.slug}</Mono>
            {project.archived && <span className="ml-2 text-xs text-ink-muted">archived</span>}
            {project.role && <span className="ml-2 text-xs text-ink-muted">your role: {project.role}</span>}
            {!project.member && <p className="mt-0.5 text-xs text-warn">You have no role in this project. Ask a project lead to add you.</p>}
            {project.description && <p className="mt-0.5 text-xs text-ink-muted">{project.description}</p>}
          </>
        )}
      </Td>
      <Td>{project.kind === 'team' ? `team ${project.team}` : `${project.owner} (personal)`}</Td>
      <Td>{project.counts.agents}</Td>
      <Td>{project.counts.datasets}</Td>
      <Td>{project.counts.corpora}</Td>
      <Td>{project.counts.prompts}</Td>
      <Td>{project.counts.workflows}</Td>
      <Td>
        <div className="flex justify-end gap-1">
          {project.member && (
            <Button size="sm" variant="ghost" onClick={() => toggle('quota')} aria-label={`Model use of ${project.name}`} aria-expanded={panel === 'quota'}>
              <Gauge aria-hidden className="size-4" />
            </Button>
          )}
          {project.kind === 'team' && project.member && (
            <>
              <Button size="sm" variant="ghost" onClick={() => toggle('members')} aria-label={`Members of ${project.name}`} aria-expanded={panel === 'members'}>
                <Users aria-hidden className="size-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => toggle('activity')} aria-label={`Activity of ${project.name}`} aria-expanded={panel === 'activity'}>
                <History aria-hidden className="size-4" />
              </Button>
            </>
          )}
          {canEdit && !editing && (
            <>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${project.name}`}>
              <Pencil aria-hidden className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={archive} busy={update.isPending} aria-label={project.archived ? `Restore ${project.name}` : `Archive ${project.name}`}>
              {project.archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
            </Button>
            </>
          )}
        </div>
      </Td>
      </tr>
      {panel && (
        <tr>
          <td colSpan={8} className="px-3 pb-3">
            {panel === 'members' ? (
              <ProjectMembersCard project={project} />
            ) : panel === 'quota' ? (
              <ProjectQuotaCard project={project} />
            ) : (
              <ProjectActivityCard project={project} />
            )}
          </td>
        </tr>
      )}
    </>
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
          toast(`Project ${project.name} created.`, 'success');
          setSlug('');
          setName('');
          setDescription('');
          select(project.slug);
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  if (!shown) {
    return (
      <div className="mb-4">
        <Button variant="primary" onClick={() => setShown(true)}>
          New project
        </Button>
      </div>
    );
  }
  return (
    <Card className="mb-6">
      <CardHeader title="New project" />
      <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-[12rem_14rem_12rem_1fr_auto] md:items-start">
        <TextField label="Slug" required pattern={SLUG} value={slug} onChange={(event) => setSlug(event.target.value)} hint="In links and in version refs." />
        <TextField label="Name" required value={name} onChange={(event) => setName(event.target.value)} />
        <SelectField label="Owner" value={team} onChange={(event) => setTeam(event.target.value)}>
          <option value="">Me (personal)</option>
          {teamChoices.map((item) => (
            <option key={item.slug} value={item.slug}>
              team {item.slug}
            </option>
          ))}
        </SelectField>
        <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
        <div className="md:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending}>
            Create
          </Button>
        </div>
      </form>
    </Card>
  );
}
