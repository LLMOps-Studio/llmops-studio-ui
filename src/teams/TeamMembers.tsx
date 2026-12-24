import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { keys } from '../api/queries';
import type { Role, Team } from '../api/types';
import { Button, SelectField, TextField, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { t } from '../i18n';

const ROLES: Role[] = ['viewer', 'engineer', 'lead'];
const AVATAR = ['bg-[#fcd34d]', 'bg-[#a5b4fc]', 'bg-[#86efac]', 'bg-[#fda4af]'];

/** The members of a team and their roles; a lead changes them. */
export function TeamMembers({ team, canManage }: { team: Team; canManage: boolean }) {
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

  return (
    <>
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
    </>
  );
}
