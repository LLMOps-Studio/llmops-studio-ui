import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { keys, useTeams } from '../api/queries';
import type { Role, Team } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';

const ROLES: Role[] = ['viewer', 'engineer', 'lead'];

export function TeamsPage() {
  const teams = useTeams();
  const access = useAccess();

  return (
    <Page>
      <PageHeader title="Teams" description="Members and their roles. A role applies to one team." />
      {access?.canAdmin('team.create') && <CreateTeam />}
      {teams.error ? (
        <ErrorState error={teams.error} />
      ) : teams.isPending ? (
        <Spinner />
      ) : teams.data.length === 0 ? (
        <Card>
          <EmptyState title="You are not a member of a team." />
        </Card>
      ) : (
        <div className="space-y-6">
          {teams.data.map((team) => (
            <TeamCard key={team.slug} team={team} canManage={access?.can('team.members', team.slug) ?? false} />
          ))}
        </div>
      )}
    </Page>
  );
}

function CreateTeam() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/teams', { body: { slug, name } })).data,
    onSuccess: () => {
      setSlug('');
      setName('');
      toast(`Team ${slug} created.`, 'success');
      void queryClient.invalidateQueries({ queryKey: keys.teams });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card className="mb-6">
      <CardHeader title="New team" />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <TextField label="Slug" required pattern="[a-z0-9-]+" hint="Lowercase letters, digits and dashes." value={slug} onChange={(e) => setSlug(e.target.value)} />
        <TextField label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending}>
            Create
          </Button>
        </div>
      </form>
      {create.error && (
        <div className="px-4 pb-4">
          <ErrorState error={create.error} />
        </div>
      )}
    </Card>
  );
}

function TeamCard({ team, canManage }: { team: Team; canManage: boolean }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('engineer');

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.teams });
  const fail = (error: Error) => toast(error instanceof ApiError ? error.message : 'The change failed.', 'error');

  const setMember = useMutation({
    mutationFn: async (member: { username: string; role: Role }) =>
      (
        await api.PUT('/api/v1/teams/{team}/members/{username}', {
          params: { path: { team: team.slug, username: member.username } },
          body: { role: member.role },
        })
      ).data,
    onSuccess: () => {
      setUsername('');
      void refresh();
    },
    onError: fail,
  });
  const removeMember = useMutation({
    mutationFn: async (member: string) => {
      await api.DELETE('/api/v1/teams/{team}/members/{username}', { params: { path: { team: team.slug, username: member } } });
    },
    onSuccess: () => void refresh(),
    onError: fail,
  });

  const members = Object.entries(team.members).sort(([a], [b]) => a.localeCompare(b));
  const add = (event: FormEvent) => {
    event.preventDefault();
    setMember.mutate({ username, role });
  };

  return (
    <Card>
      <CardHeader
        title={
          <>
            {team.name} <Mono className="ml-1 text-ink-muted">{team.slug}</Mono>
            {!Object.values(team.members).includes('lead') && (
              <span className="ml-2 rounded-full border border-amber-500/40 px-2 py-0.5 text-xs font-medium text-amber-300" title="Add a lead: only a lead manages the members and the gate settings.">
                no lead
              </span>
            )}
          </>
        }
      />
      <Table>
        <thead>
          <tr>
            <Th>Member</Th>
            <Th>Role</Th>
            {canManage && <Th className="w-24">Action</Th>}
          </tr>
        </thead>
        <tbody>
          {members.length === 0 && (
            <tr>
              <Td colSpan={canManage ? 3 : 2} className="text-ink-muted">
                No members.
              </Td>
            </tr>
          )}
          {members.map(([member, memberRole]) => (
            <tr key={member}>
              <Td>{member}</Td>
              <Td>
                {canManage ? (
                  <>
                    <label className="sr-only" htmlFor={`${team.slug}-${member}-role`}>
                      Role of {member}
                    </label>
                    <select
                      id={`${team.slug}-${member}-role`}
                      value={memberRole}
                      onChange={(e) => setMember.mutate({ username: member, role: e.target.value as Role })}
                      className="h-8 rounded-md border border-line-strong bg-canvas px-2 text-sm"
                    >
                      {ROLES.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </>
                ) : (
                  memberRole
                )}
              </Td>
              {canManage && (
                <Td>
                  <Button size="sm" variant="ghost" onClick={() => removeMember.mutate(member)} aria-label={`Remove ${member}`}>
                    Remove
                  </Button>
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      {canManage && (
        <form onSubmit={add} className="grid gap-4 p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-start">
          <TextField label="Username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </SelectField>
          <div className="sm:pt-[26px]">
            <Button type="submit" busy={setMember.isPending}>
              Add member
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
