import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { useProjects } from '../api/queries';
import type { Invite, ProjectRole, Role, Team } from '../api/types';
import { Button, Card, CardHeader, Mono, SelectField, Table, Td, TextField, Th, useToast } from '../components/ui';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

const ROLES: Role[] = ['viewer', 'engineer', 'lead'];
const PROJECT_ROLES: ProjectRole[] = ['viewer', 'reviewer', 'engineer', 'lead'];

/** The address of the sign-up page of a token (also under the base path of GitHub Pages). */
function joinUrl(token: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/?$/, '/')}join/${token}`;
}

/** Sign-up links of a team: a lead shares one link with many people. */
export function TeamInvites({ team }: { team: Team }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const projects = useProjects();
  const key = ['invites', team.slug] as const;
  const invites = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Invite[]> =>
      (await api.GET('/api/v1/teams/{team}/invites', { params: { path: { team: team.slug } } })).data ?? [],
  });
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role>('engineer');
  const [project, setProject] = useState('');
  const [projectRole, setProjectRole] = useState<ProjectRole>('engineer');
  const [days, setDays] = useState('7');
  const [uses, setUses] = useState('25');
  const [link, setLink] = useState<string | null>(null);

  const fail = (error: Error) => toast(error instanceof ApiError ? error.message : t('The change failed.'), 'error');
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/teams/{team}/invites', {
          params: { path: { team: team.slug } },
          body: {
            role,
            project: project || null,
            project_role: project ? projectRole : null,
            expires_in_days: Number(days),
            max_uses: Number(uses),
          },
        })
      ).data,
    onSuccess: (created) => {
      if (created) setLink(joinUrl(created.token));
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });
  const revoke = useMutation({
    mutationFn: async (prefix: string) => {
      await api.DELETE('/api/v1/teams/{team}/invites/{prefix}', { params: { path: { team: team.slug, prefix } } });
    },
    onSuccess: () => {
      toast(t('Link revoked.'), 'success');
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    toast(t('Link copied.'), 'success');
  };
  const teamProjects = (projects.data ?? []).filter((item) => item.team === team.slug);
  const active = (invites.data ?? []).filter((invite) => invite.active);

  return (
    <Card aria-label={t('Invite links of {0}', team.name)} className="overflow-hidden">
      <CardHeader title={t('Invite links')} note={t('each person picks a username and a password')} />
      {open && (
        <form onSubmit={submit} className="eb-pop grid gap-3 border-t border-line px-[18px] py-4 sm:grid-cols-2">
          <SelectField label={t('Team role')} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </SelectField>
          <SelectField label={t('Project')} value={project} onChange={(e) => setProject(e.target.value)} hint={t('Optional: also a role in one project.')}>
            <option value="">{t('(no project)')}</option>
            {teamProjects.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </SelectField>
          {project && (
            <SelectField label={t('Project role')} value={projectRole} onChange={(e) => setProjectRole(e.target.value as ProjectRole)}>
              {PROJECT_ROLES.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </SelectField>
          )}
          <TextField label={t('Expires in days')} type="number" min={1} max={30} required value={days} onChange={(e) => setDays(e.target.value)} />
          <TextField label={t('Most sign-ups')} type="number" min={1} max={500} required value={uses} onChange={(e) => setUses(e.target.value)} />
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" busy={create.isPending}>
              {t('Make link')}
            </Button>
          </div>
        </form>
      )}
      {link && (
        <div role="status" className="eb-pop flex flex-col gap-2 border-t border-line bg-amber-soft px-[18px] py-3">
          <span className="text-xs font-semibold text-link">{t('Copy the link now. It is not shown again.')}</span>
          <div className="flex items-center gap-2">
            <Mono className="min-w-0 flex-1 truncate text-xs">{link}</Mono>
            <Button size="sm" variant="primary" onClick={() => void copy()}>
              {t('Copy')}
            </Button>
          </div>
        </div>
      )}
      {active.length > 0 && (
        <Table aria-label={t('Active links')}>
          <thead>
            <tr>
              <Th>{t('Team role')}</Th>
              <Th>{t('Also in a project')}</Th>
              <Th>{t('Used')}</Th>
              <Th>{t('Until')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {active.map((invite) => (
              <tr key={invite.prefix}>
                <Td title={invite.prefix}>{invite.role}</Td>
                <Td>{invite.project ? `${invite.project}: ${invite.project_role}` : '–'}</Td>
                <Td>{t('{0} of {1}', invite.uses, invite.max_uses)}</Td>
                <Td className="whitespace-nowrap">{formatDate(invite.expires_at)}</Td>
                <Td className="text-right">
                  <Button size="sm" onClick={() => revoke.mutate(invite.prefix)} aria-label={t('Revoke link {0}', invite.prefix)}>
                    {t('Revoke')}
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="flex justify-end border-t border-line px-[18px] py-3">
        <Button aria-expanded={open} onClick={() => setOpen(!open)}>
          {t('New link')}
        </Button>
      </div>
    </Card>
  );
}
