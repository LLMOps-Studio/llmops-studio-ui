import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { useSetRollbackGate } from '../api/accounts';
import { keys, useTeams, useUsers } from '../api/queries';
import type { Role, Team } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { Page } from '../layout/AppShell';
import { t } from '../i18n';
import { TeamInvites } from './TeamInvites';

const ROLES: Role[] = ['viewer', 'engineer', 'lead'];
const AVATAR = ['bg-[#fcd34d]', 'bg-[#a5b4fc]', 'bg-[#86efac]', 'bg-[#fda4af]'];

export function TeamsPage() {
  const teams = useTeams();
  const access = useAccess();

  return (
    <Page>
      <PageHeader title={t('Teams')} description={t('Members and their roles. A role gives the same rights in every project of the team.')} />
      {access?.canAdmin('team.create') && <CreateTeam />}
      {teams.error ? (
        <ErrorState error={teams.error} />
      ) : teams.isPending ? (
        <Spinner />
      ) : teams.data.length === 0 ? (
        <Card>
          <EmptyState title={t('You are not a member of a team.')} />
        </Card>
      ) : (
        <ul aria-label={t('Teams')} className="grid gap-4 lg:grid-cols-2">
          {teams.data.map((team) => (
            <TeamCard key={team.slug} team={team} canManage={access?.can('team.members', team.slug) ?? false} />
          ))}
        </ul>
      )}
    </Page>
  );
}

function CreateTeam() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [lead, setLead] = useState('');
  const users = useUsers(true);
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/teams', { body: { slug, name, lead: lead || null } })).data,
    onSuccess: () => {
      setSlug('');
      setName('');
      setLead('');
      toast(t('Team {0} created.', slug), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.teams });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <CardHeader title={t('New team')} />
      <form onSubmit={submit} className="grid gap-4 px-5 pb-5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start">
        <TextField label={t('Slug')} required pattern="[a-z0-9-]+" hint={t('Lowercase letters, digits and dashes.')} value={slug} onChange={(e) => setSlug(e.target.value)} />
        <TextField label={t('Name')} required value={name} onChange={(e) => setName(e.target.value)} />
        <SelectField label={t('Lead')} hint={t('The lead adds the members and can change the rules of the team.')} value={lead} onChange={(e) => setLead(e.target.value)}>
          <option value="">{t('Choose later')}</option>
          {(users.data ?? [])
            .filter((user) => user.is_active)
            .map((user) => (
              <option key={user.id} value={user.username}>
                {user.display_name || user.username}
              </option>
            ))}
        </SelectField>
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending}>
            {t('Create')}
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
  const fail = (error: Error) => toast(error instanceof ApiError ? error.message : t('The change failed.'), 'error');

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

  const lead = Object.values(team.members).includes('lead');
  return (
    <li className="eb-enter flex flex-col gap-3.5 rounded-2xl border border-line bg-surface p-[18px] backdrop-blur-sm">
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold text-strong">{team.name}</h2>
          <span className="text-xs text-ink-muted">
            {t('team')} <Mono className="text-xs">{team.slug}</Mono> · {members.length} {t('member')}{members.length === 1 ? '' : 's'}
          </span>
        </div>
        <span className="flex-1" />
        {!lead && (
          <span className="rounded-full bg-amber-soft px-2.5 py-[3px] text-[11px] font-bold text-link" title={t('Add a lead: only a lead manages the members and the gate settings.')}>
            {t('no lead')}
          </span>
        )}
      </div>
      <ul aria-label={t('Members of {0}', team.name)} className="flex flex-col gap-2">
        {members.length === 0 && <li className="text-[13px] text-ink-muted">{t('No members.')}</li>}
        {members.map(([member, memberRole], index) => (
          <li key={member} className="flex items-center gap-3 rounded-[10px] bg-well px-3 py-2">
            <span aria-hidden className={cn('grid size-7 place-items-center rounded-full text-[10px] font-bold text-[#1e1b4b] uppercase', AVATAR[index % AVATAR.length])}>
              {member.slice(0, 2)}
            </span>
            <span className="text-sm text-ink">{member}</span>
            <span className="flex-1" />
            {canManage ? (
              <>
                <label className="sr-only" htmlFor={`${team.slug}-${member}-role`}>
                  {t('Role of')} {member}
                </label>
                <select
                  id={`${team.slug}-${member}-role`}
                  value={memberRole}
                  onChange={(e) => setMember.mutate({ username: member, role: e.target.value as Role })}
                  className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-ink"
                >
                  {ROLES.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                <Button size="sm" variant="ghost" onClick={() => removeMember.mutate(member)} aria-label={t('Remove {0}', member)}>
                  {t('Remove')}
                </Button>
              </>
            ) : (
              <span className={cn('rounded-full px-2.5 py-[3px] text-[11px] font-bold', memberRole === 'lead' ? 'bg-amber-soft text-link' : 'bg-surface text-ink-muted')}>{memberRole}</span>
            )}
          </li>
        ))}
      </ul>
      {canManage && (
        <form onSubmit={add} className="grid gap-3 border-t border-line pt-3.5 sm:grid-cols-[1fr_10rem_auto] sm:items-start">
          <TextField label={t('Username')} required value={username} onChange={(e) => setUsername(e.target.value)} />
          <SelectField label={t('Role')} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </SelectField>
          <div className="sm:pt-[26px]">
            <Button type="submit" busy={setMember.isPending}>
              {t('Add member')}
            </Button>
          </div>
        </form>
      )}
      <RollbackRule team={team} canManage={canManage} />
      {canManage && <TeamInvites team={team} />}
    </li>
  );
}

/** The team rule for a roll back. Everybody reads it, a lead changes it. */
function RollbackRule({ team, canManage }: { team: Team; canManage: boolean }) {
  const toast = useToast();
  const save = useSetRollbackGate(team.slug);
  const text = team.rollback_needs_gate ? t('A roll back needs a gate first.') : t('A roll back needs a note, but no gate.');
  if (!canManage) return <p className="border-t border-line pt-3.5 text-xs text-ink-muted">{text}</p>;
  return (
    <label className="flex items-start gap-2.5 border-t border-line pt-3.5 text-[13px] text-ink-soft">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-primary-500"
        checked={team.rollback_needs_gate}
        disabled={save.isPending}
        onChange={(event) => save.mutate(event.target.checked, { onError: (error) => toast(error.message, 'error') })}
      />
      <span>
        {t('A roll back needs a gate')}
        <span className="block text-xs text-ink-muted">{t('Off: a lead can put an earlier production version back at once, with a note.')}</span>
      </span>
    </label>
  );
}
