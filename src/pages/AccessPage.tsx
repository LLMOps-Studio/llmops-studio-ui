import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { keys, useProjects, useUsers } from '../api/queries';
import type { ApiKey, ApiKeyCreated, ProjectRole } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Table, Tag, Td, TextField, Th, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';

export function AccessPage() {
  const access = useAccess();
  return (
    <Page>
      <PageHeader title="Access" description="API keys for CI and scripts. A key has the access of its user, or works in one project only with at most a role you choose." />
      <div className="flex flex-col gap-5">
        <ApiKeys />
        {access?.canAdmin('user.manage') && (
          <>
            <Users />
            <CreateUser />
          </>
        )}
      </div>
    </Page>
  );
}

function ApiKeys() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [days, setDays] = useState('90');
  const [project, setProject] = useState('');
  const [role, setRole] = useState<ProjectRole | ''>('');
  const projects = useProjects();
  const choices = (projects.data ?? []).filter((item) => item.member && !item.archived);
  const [created, setCreated] = useState<ApiKeyCreated | null>(null);
  const [adding, setAdding] = useState(false);

  const list = useQuery({
    queryKey: keys.apiKeys,
    queryFn: async (): Promise<ApiKey[]> => (await api.GET('/api/v1/me/api-keys')).data ?? [],
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.apiKeys });
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/me/api-keys', {
          body: { name, expires_in_days: days ? Number(days) : null, project: project || null, role: project && role ? role : null },
        })
      ).data as ApiKeyCreated,
    onSuccess: (key) => {
      setCreated(key);
      setAdding(false);
      setName('');
      void refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: async (prefix: string) => {
      await api.DELETE('/api/v1/me/api-keys/{prefix}', { params: { path: { prefix } } });
    },
    onSuccess: () => {
      toast('Key revoked.', 'success');
      void refresh();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  const copy = async (key: string) => {
    await navigator.clipboard.writeText(key);
    toast('Key copied.', 'success');
  };

  return (
    <section aria-label="API keys" className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2.5">
        <h2 className="text-[15px] font-semibold text-strong">API keys</h2>
        <span className="flex-1" />
        <Button variant="primary" size="sm" className="min-h-9" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          New key
        </Button>
      </div>
      {adding && (
        <Card className="eb-pop">
          <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-[1fr_10rem_12rem_12rem_auto] sm:items-start">
            <TextField label="Name" required placeholder="github-actions" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="Expires in days" type="number" min={1} max={365} hint="1 to 365. Empty: no expiry." value={days} onChange={(e) => setDays(e.target.value)} />
            <SelectField label="Project" value={project} onChange={(e) => setProject(e.target.value)} hint="A CI key: one project only.">
              <option value="">Every project (like me)</option>
              {choices.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </SelectField>
            <SelectField label="Key role" value={role} disabled={!project} onChange={(e) => setRole(e.target.value as ProjectRole | '')} hint="At most your own role.">
              <option value="">My role</option>
              <option value="viewer">viewer</option>
              <option value="reviewer">reviewer</option>
              <option value="engineer">engineer</option>
              <option value="lead">lead</option>
            </SelectField>
            <div className="sm:pt-[26px]">
              <Button type="submit" variant="primary" busy={create.isPending}>
                Create key
              </Button>
            </div>
          </form>
          {create.error && (
            <div className="px-5 pb-5">
              <ErrorState error={create.error} />
            </div>
          )}
        </Card>
      )}
      {created && (
        <div role="status" className="eb-pop rounded-[14px] border border-pass-bar/40 bg-pass-bg/40 p-4 text-sm">
          <p className="text-pass">Copy the key now. The server keeps only its hash, so it does not show the key again.</p>
          <div className="mt-2 flex items-center gap-2">
            <Mono className="flex-1 break-all text-ink">{created.key}</Mono>
            <Button size="sm" onClick={() => void copy(created.key)} aria-label="Copy the key">
              <Copy aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      )}
      {list.error ? (
        <ErrorState error={list.error} />
      ) : list.isPending ? (
        <Spinner />
      ) : list.data.length === 0 ? (
        <Card>
          <EmptyState title="No API keys." />
        </Card>
      ) : (
        <ul aria-label="Your API keys" className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {list.data.map((key) => (
            <li key={key.prefix} className={cn('eb-enter flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-4 backdrop-blur-sm', key.revoked_at && 'opacity-60')}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-strong">{key.name}</span>
                <span className="flex-1" />
                <Tag>{key.role ?? (key.project ? 'my role' : 'like me')}</Tag>
              </div>
              <Mono className="text-xs text-ink-muted">{key.prefix}…</Mono>
              <span className="text-xs text-ink-muted">
                {key.project ?? 'every project'} · created {formatDate(key.created_at)} · last used {key.last_used_at ? formatDate(key.last_used_at) : 'never'}
              </span>
              <div className="mt-auto flex items-center justify-between pt-1 text-xs text-ink-muted">
                <span>{key.revoked_at ? 'revoked' : key.expires_at ? `expires ${formatDate(key.expires_at)}` : 'no expiry'}</span>
                {!key.revoked_at && (
                  <Button size="sm" variant="ghost" onClick={() => revoke.mutate(key.prefix)} aria-label={`Revoke ${key.name}`}>
                    Revoke
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Users() {
  const users = useUsers(true);
  return (
    <Card>
      <CardHeader title="Users" />
      {users.error ? (
        <div className="p-4">
          <ErrorState error={users.error} />
        </div>
      ) : users.isPending ? (
        <Spinner />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Username</Th>
              <Th>Display name</Th>
              <Th>Role</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {users.data.map((user) => (
              <tr key={user.id}>
                <Td>
                  <Mono>{user.username}</Mono>
                </Td>
                <Td>{user.display_name || <span className="text-ink-muted">none</span>}</Td>
                <Td>{user.is_admin ? 'platform admin' : 'team roles only'}</Td>
                <Td>{user.is_active ? 'active' : <span className="text-ink-muted">disabled</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function CreateUser() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const create = useMutation({
    mutationFn: async () =>
      (await api.POST('/api/v1/users', { body: { username, display_name: displayName, password, is_admin: isAdmin } })).data,
    onSuccess: () => {
      toast(`User ${username} created. Add the user to a team on the Teams page.`, 'success');
      void queryClient.invalidateQueries({ queryKey: keys.users });
      setUsername('');
      setDisplayName('');
      setPassword('');
      setIsAdmin(false);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <CardHeader title="New user" />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-3 sm:items-start">
        <TextField label="Username" required value={username} onChange={(e) => setUsername(e.target.value)} />
        <TextField label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <TextField
          label="Initial password"
          type="password"
          required
          minLength={12}
          autoComplete="new-password"
          hint="At least 12 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} className="size-4 accent-primary-500" />
          Platform admin
        </label>
        <div className="sm:col-span-2 sm:text-right">
          <Button type="submit" variant="primary" busy={create.isPending}>
            Create user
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
