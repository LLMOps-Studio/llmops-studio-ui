import { useState, type FormEvent } from 'react';
import { useProjectActivity, useProjectMembers, useRemoveProjectMember, useSetProjectMember, useTeams } from '../api/queries';
import type { Project, ProjectRole } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, SelectField, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';

const ROLES: { value: ProjectRole; label: string }[] = [
  { value: 'viewer', label: t('viewer: reads') },
  { value: 'reviewer', label: t('reviewer: reads, runs gates, writes notes') },
  { value: 'engineer', label: t('engineer: builds agents, datasets, runs, labs') },
  { value: 'lead', label: t('lead: promotes, manages members') },
];

const KINDS = ['', 'agent', 'version', 'gate', 'asset', 'prompt', 'workflow', 'run', 'note', 'project', 'provider'];

/**
 * The members of a team project. A team lead is a lead in every project
 * of the team; a team member without a project role sees the name only.
 */
export function ProjectMembersCard({ project }: { project: Project }) {
  const access = useAccess();
  const members = useProjectMembers(project.slug);
  const teams = useTeams();
  const setMember = useSetProjectMember(project.slug);
  const removeMember = useRemoveProjectMember(project.slug);
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<ProjectRole>('viewer');
  const canManage = access?.canIn('project.members', project.team ?? null, project.slug) ?? false;
  const team = teams.data?.find((item) => item.slug === project.team);
  const inProject = new Set((members.data ?? []).map((member) => member.username));
  const candidates = Object.keys(team?.members ?? {})
    .filter((name) => !inProject.has(name))
    .sort();
  const fail = (error: Error) => toast(error.message, 'error');

  const add = (event: FormEvent) => {
    event.preventDefault();
    setMember.mutate(
      { username, role },
      {
        onSuccess: () => {
          toast(t('{0} is {1} in {2}.', username, role, project.name), 'success');
          setUsername('');
        },
        onError: fail,
      },
    );
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Members of {0}', project.name)} />
      {members.error ? (
        <ErrorState error={members.error} />
      ) : members.isPending ? (
        <Spinner />
      ) : members.data.length === 0 ? (
        <EmptyState title={t('No members.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('User')}</Th>
              <Th>{t('Role')}</Th>
              <Th>{''}</Th>
            </tr>
          </thead>
          <tbody>
            {members.data.map((member) => (
              <tr key={member.username}>
                <Td>
                  {member.display_name || member.username} <Mono className="text-ink-muted">{member.username}</Mono>
                </Td>
                <Td>
                  {member.team_lead || !canManage ? (
                    <span>{member.team_lead ? t('lead (team lead)') : member.role}</span>
                  ) : (
                    <SelectField
                      label={t('Role of {0}', member.username)}
                      value={member.role}
                      onChange={(event) =>
                        setMember.mutate(
                          {
                            username: member.username,
                            role: event.target.value as ProjectRole,
                          },
                          { onError: fail },
                        )
                      }
                    >
                      {ROLES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </SelectField>
                  )}
                </Td>
                <Td>
                  {canManage && !member.team_lead && (
                    <Button size="sm" variant="ghost" busy={removeMember.isPending} onClick={() => removeMember.mutate(member.username, { onError: fail })}>
                      {t('Remove')}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {canManage && (
        <form onSubmit={add} className="grid gap-3 border-t border-line p-4 md:grid-cols-[14rem_1fr_auto] md:items-start">
          <SelectField label={t('Team member')} required value={username} onChange={(event) => setUsername(event.target.value)} hint={t('Add the user to the team first.')}>
            <option value="">{t('Choose a user')}</option>
            {candidates.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>
          <SelectField label={t('Project role')} value={role} onChange={(event) => setRole(event.target.value as ProjectRole)}>
            {ROLES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>
          <div className="md:pt-[26px]">
            <Button type="submit" variant="primary" busy={setMember.isPending} disabled={!username}>
              {t('Add')}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

/** Who did what in the project, and when (its audit entries). */
export function ProjectActivityCard({ project }: { project: Project }) {
  const [user, setUser] = useState('');
  const [kind, setKind] = useState('');
  const activity = useProjectActivity(project.slug, user.trim(), kind);

  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Activity of {0}', project.name)} />
      <div className="grid gap-3 p-4 md:grid-cols-[14rem_14rem]">
        <TextField label={t('User')} value={user} onChange={(event) => setUser(event.target.value)} placeholder={t('every user')} />
        <SelectField label={t('Kind')} value={kind} onChange={(event) => setKind(event.target.value)}>
          {KINDS.map((item) => (
            <option key={item} value={item}>
              {item || t('every kind')}
            </option>
          ))}
        </SelectField>
      </div>
      {activity.error ? (
        <ErrorState error={activity.error} />
      ) : activity.isPending ? (
        <Spinner />
      ) : activity.data.length === 0 ? (
        <EmptyState title={t('No activity.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('When')}</Th>
              <Th>{t('Who')}</Th>
              <Th>{t('What')}</Th>
              <Th>{t('Object')}</Th>
              <Th>{t('Reason')}</Th>
            </tr>
          </thead>
          <tbody>
            {activity.data.map((entry) => (
              <tr key={entry.id}>
                <Td className="whitespace-nowrap">{new Date(entry.at).toLocaleString()}</Td>
                <Td>{entry.actor ?? t('system')}</Td>
                <Td>
                  <Mono>{entry.action}</Mono>
                </Td>
                <Td>
                  <Mono>{entry.target}</Mono>
                </Td>
                <Td>{entry.reason}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
