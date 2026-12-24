import { KeyRound, UserCheck, UserX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChangeMyPassword, useResetPassword, useSetUserActive } from '../api/accounts';
import { useUsers } from '../api/queries';
import type { User } from '../api/types';
import { useMe } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Modal, SearchBox, Spinner, StateChip, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';

const MIN_PASSWORD = 12;

/** Every account, for the platform admin. */
export function UsersCard() {
  const users = useUsers(true);
  const me = useMe();
  const [search, setSearch] = useState('');
  const [resetting, setResetting] = useState<User | null>(null);
  const [closing, setClosing] = useState<User | null>(null);
  const wanted = search.trim().toLowerCase();
  const shown = (users.data ?? []).filter((user) => `${user.username} ${user.display_name}`.toLowerCase().includes(wanted));
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('People')} note={users.data && `${users.data.length}`} actions={<SearchBox label={t('Find a user')} value={search} onChange={setSearch} />} />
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
              <Th>{t('Username')}</Th>
              <Th>{t('Display name')}</Th>
              <Th>{t('Role')}</Th>
              <Th>{t('Status')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((user) => (
              <tr key={user.id}>
                <Td>
                  <span className="font-semibold text-strong">{user.username}</span>
                </Td>
                <Td>{user.display_name || <span className="text-ink-muted">{t('none')}</span>}</Td>
                <Td>{user.is_admin ? t('platform admin') : t('team roles only')}</Td>
                <Td><StateChip tone={user.is_active ? 'good' : 'none'}>{user.is_active ? t('ACTIVE') : t('INACTIVE')}</StateChip></Td>
                <Td>
                  {user.username !== me.data?.username && (
                    <UserActions user={user} onReset={() => setResetting(user)} onClose={() => setClosing(user)} />
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {resetting && <ResetPassword user={resetting} onDone={() => setResetting(null)} />}
      {closing && <CloseAccount user={closing} onDone={() => setClosing(null)} />}
    </Card>
  );
}

function UserActions({ user, onReset, onClose }: { user: User; onReset: () => void; onClose: () => void }) {
  const toast = useToast();
  const activate = useSetUserActive();
  const open = () =>
    activate.mutate(
      { username: user.username, active: true },
      {
        onSuccess: () => toast(t('{0} can sign in again.', user.username), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Button size="sm" variant="ghost" onClick={onReset} aria-label={t('New password for {0}', user.username)}>
        <KeyRound aria-hidden className="size-4" /> {t('New password')}
      </Button>
      {user.is_active ? (
        <Button size="sm" variant="ghost" onClick={onClose} aria-label={t('Deactivate {0}', user.username)}>
          <UserX aria-hidden className="size-4" /> {t('Deactivate')}
        </Button>
      ) : (
        <Button size="sm" variant="ghost" busy={activate.isPending} onClick={open} aria-label={t('Activate {0}', user.username)}>
          <UserCheck aria-hidden className="size-4" /> {t('Activate')}
        </Button>
      )}
    </div>
  );
}

function CloseAccount({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const close = useSetUserActive();
  const confirm = () =>
    close.mutate(
      { username: user.username, active: false },
      {
        onSuccess: () => {
          toast(t('{0} is deactivated.', user.username), 'success');
          onDone();
        },
      },
    );
  return (
    <Modal title={t('Deactivate {0}?', user.username)} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('The user is signed out now and cannot sign in. The API keys of the user stop for good. Their agents, gates and notes stay. You can activate the account again.')}</p>
        {close.error && <ErrorState error={close.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button variant="danger" busy={close.isPending} onClick={confirm}>
            <UserX aria-hidden className="size-4" /> {t('Deactivate')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ResetPassword({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const reset = useResetPassword();
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    reset.mutate(
      { username: user.username, password },
      {
        onSuccess: () => {
          toast(t('{0} has a new password.', user.username), 'success');
          onDone();
        },
      },
    );
  };
  return (
    <Modal title={t('New password for {0}', user.username)} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('New password')}
          type="password"
          required
          minLength={MIN_PASSWORD}
          autoComplete="new-password"
          hint={t('At least 12 characters. Give it to the user in person: the user is signed out everywhere and can change it on this page.')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {reset.error && <ErrorState error={reset.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button type="submit" variant="primary" busy={reset.isPending}>
            <KeyRound aria-hidden className="size-4" /> {t('Set password')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** The signed-in user changes their own password. */
export function MyPassword() {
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
    </Card>
  );
}
