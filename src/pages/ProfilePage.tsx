import { useState, type FormEvent } from 'react';
import { useChangeMyName, useChangeMyPassword, useMyPasswordLinks } from '../api/accounts';
import { useMe } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Mono, PageHeader, Spinner, Tag, TextField, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import type { Me, PasswordLinkRecord } from '../api/types';
import { formatDate } from '../lib/format';

export const MIN_PASSWORD = 12;

/** The signed-in user changes the own name and password, and sees the own roles. */
export function ProfilePage() {
  const { data: me } = useMe();
  return (
    <Page>
      <PageHeader title={t('My profile')} />
      {me ? (
        <>
          <MyName key={me.username} me={me} />
          <MyRoles me={me} />
          <MyPassword />
        </>
      ) : (
        <Spinner />
      )}
    </Page>
  );
}

function MyName({ me }: { me: Me }) {
  const toast = useToast();
  const change = useChangeMyName();
  const [name, setName] = useState(me.display_name);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(name, {
      onSuccess: (saved) => {
        setName(saved.display_name);
        toast(t('Saved.'), 'success');
      },
    });
  };
  return (
    <Card>
      <CardHeader title={t('Name')} />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <TextField label={t('Display name')} required maxLength={200} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        <TextField label={t('Username')} readOnly value={me.username} hint={t('You sign in with it. It does not change: the records use it.')} />
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={change.isPending} disabled={!name.trim() || name.trim() === me.display_name}>
            {t('Save')}
          </Button>
        </div>
      </form>
      {change.error && (
        <div className="px-4 pb-4">
          <ErrorState error={change.error} />
        </div>
      )}
    </Card>
  );
}

function MyRoles({ me }: { me: Me }) {
  const rows = [...Object.entries(me.roles), ...Object.entries(me.project_roles ?? {})];
  return (
    <Card>
      <CardHeader title={t('My roles')} note={t('A team lead changes them.')} />
      <div className="flex flex-wrap gap-2.5 px-4 pb-4 text-sm">
        {me.is_admin && <Tag>{t('platform admin')}</Tag>}
        {rows.map(([place, role]) => (
          <span key={place} className="inline-flex items-center gap-2">
            <Mono>{place}</Mono> <Tag>{t(role)}</Tag>
          </span>
        ))}
        {!me.is_admin && rows.length === 0 && <span className="text-ink-muted">{t('You are in no team yet.')}</span>}
      </div>
    </Card>
  );
}

/** The links that an admin made in the last 90 days: who, when, and what came of them. */
function PasswordLinks() {
  const links = useMyPasswordLinks().data ?? [];
  if (links.length === 0) return null;
  return (
    <ul aria-label={t('Password links from an admin')} className="border-t border-line px-4 py-3 text-[13px] text-ink-soft">
      {links.map((link) => (
        <li key={link.id}>
          {t('{0}: a password link of {1}', formatDate(link.created_at), link.created_by ?? t('an admin'))} · <span className="font-semibold text-ink">{linkState(link)}</span>
        </li>
      ))}
    </ul>
  );
}

function linkState(link: PasswordLinkRecord): string {
  if (link.used_at) return t('used on {0}', formatDate(link.used_at));
  if (link.cancelled_at) return t('cancelled');
  return link.open ? t('waits for you') : t('too old');
}

function MyPassword() {
  const toast = useToast();
  const change = useChangeMyPassword();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(
      { current, password },
      {
        onSuccess: () => {
          setCurrent('');
          setPassword('');
          toast(t('Your password is changed. Your other devices are signed out.'), 'success');
        },
      },
    );
  };
  return (
    <Card>
      <CardHeader title={t('My password')} />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <TextField label={t('Current password')} type="password" required autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
        <TextField
          label={t('New password')}
          type="password"
          required
          minLength={MIN_PASSWORD}
          autoComplete="new-password"
          hint={t('At least 12 characters.')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={change.isPending}>
            {t('Change password')}
          </Button>
        </div>
      </form>
      {change.error && (
        <div className="px-4 pb-4">
          <ErrorState error={change.error} />
        </div>
      )}
      <PasswordLinks />
    </Card>
  );
}
