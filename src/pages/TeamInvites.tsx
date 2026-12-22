import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { useProjects } from '../api/queries';
import type { Invite, ProjectRole, Role, Team } from '../api/types';
import { Button, Mono, SelectField, TextField, useToast } from '../components/ui';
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
    <section aria-label={t('Invite links of {0}', team.name)} className="flex flex-col gap-2.5 border-t border-line pt-3.5">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-strong">{t('Invite links')}</h3>
        <span className="flex-1" />
        <Button size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t('New link')}
        </Button>
      </div>
      <p className="text-xs text-ink-muted">{t('Share one link with many people. Each person picks a username and a password and joins with the roles of the link.')}</p>
      {open && (
        <form onSubmit={submit} className="eb-pop grid gap-3 rounded-xl bg-well p-3 sm:grid-cols-2">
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
        <div role="status" className="eb-pop flex flex-col gap-2 rounded-xl border border-primary-500/40 bg-amber-soft p-3">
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
        <ul aria-label={t('Active links')} className="flex flex-col gap-1.5">
          {active.map((invite) => (
            <li key={invite.prefix} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] bg-well px-3 py-2 text-[13px]">
              <Mono className="text-xs">{invite.prefix}</Mono>
              <span className="text-ink">
                {invite.role}
                {invite.project && ` · ${invite.project} (${invite.project_role})`}
              </span>
              <span className="text-xs text-ink-muted">
                {t('{0} of {1} used', String(invite.uses), String(invite.max_uses))} · {t('until {0}', formatDate(invite.expires_at))}
              </span>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" onClick={() => revoke.mutate(invite.prefix)} aria-label={t('Revoke link {0}', invite.prefix)}>
                {t('Revoke')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
