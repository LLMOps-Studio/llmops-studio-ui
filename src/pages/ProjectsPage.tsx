import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useCreateProject, useProjects, useTeams } from '../api/queries';
import { ArchivedCard } from '../archive/ArchivedCard';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, Modal, PageHeader, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { useProjectChoice } from '../projects/ProjectContext';
import { ProjectSelection } from '../projects/selection';
import { ProjectTable } from '../projects/ProjectTable';
import { t } from '../i18n';

const SLUG = '[a-z0-9][a-z0-9-]*';

/** Personal projects of the user and the projects of the user's teams, one line each (canvas: Teams, Projects). */
export function ProjectsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const { selected, select } = useProjectChoice();
  const projects = useProjects(showArchived);

  return (
    <Page>
      <PageHeader
        crumb={t('Operate')}
        title={t('Projects')}
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="accent-[#f59e0b]" />
              {t('Show the archive')}
            </label>
            <NewProject />
          </>
        }
      />
      {projects.error ? (
        <ErrorState error={projects.error} />
      ) : projects.isPending ? (
        <Spinner />
      ) : projects.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No projects.')} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ProjectTable label={t('Projects')} projects={projects.data} chosen={selected} onChoose={select} />
        </Card>
      )}
      {showArchived && <ArchivedCard />}
    </Page>
  );
}

/** A personal project, or a project of a team where the user may write. */
function NewProject() {
  const [params, setParams] = useSearchParams();
  const access = useAccess();
  const teams = useTeams();
  const create = useCreateProject();
  const toast = useToast();
  const shown = params.get('new') === '1';
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [team, setTeam] = useState(params.get('team') ?? '');
  const teamChoices = (teams.data ?? []).filter((item) => access?.can('project.write', item.slug));

  /** Opens or closes the window. `project` also selects the new project: two changes of the URL in one step lose the first. */
  const show = (on: boolean, project?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('team');
        if (on) next.set('new', '1');
        else next.delete('new');
        if (project) next.set(ProjectSelection.PARAM, project);
        return next;
      },
      { replace: true },
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(
      { slug, name, description, team: team || null },
      {
        onSuccess: (project) => {
          toast(t('Project {0} created.', project.name), 'success');
          show(false, project.slug);
          setSlug('');
          setName('');
          setDescription('');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  return (
    <div>
      <Button variant="primary" onClick={() => show(true)}>
        {t('New project')}
      </Button>
      {shown && (
        <Modal title={t('New project')} onClose={() => show(false)}>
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
              <Button type="button" variant="ghost" onClick={() => show(false)}>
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
