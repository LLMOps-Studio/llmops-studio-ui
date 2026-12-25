import { KeyRound, LogOut, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { useMakePasswordLink, useSetUserActive, useSignUserOut } from '../api/accounts';
import { useSetAdmin } from '../api/edits';
import { useUsers } from '../api/queries';
import type { User } from '../api/types';
import { useMe } from '../auth/session';
import { appUrl, CopyLink } from '../components/CopyLink';
import { Button, Card, CardHeader, ErrorState, Modal, SearchBox, Spinner, StateChip, Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';

/** Every account, for the platform admin. */
export function UsersCard() {
  const users = useUsers(true);
  const me = useMe();
  const [search, setSearch] = useState('');
  const [linking, setLinking] = useState<User | null>(null);
  const [leaving, setLeaving] = useState<User | null>(null);
  const [closing, setClosing] = useState<User | null>(null);
  const [rights, setRights] = useState<User | null>(null);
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
                    <UserActions user={user} onLink={() => setLinking(user)} onSignOut={() => setLeaving(user)} onClose={() => setClosing(user)} onAdmin={() => setRights(user)} />
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {linking && <PasswordLink user={linking} onDone={() => setLinking(null)} />}
      {leaving && <SignOut user={leaving} onDone={() => setLeaving(null)} />}
      {rights && <AdminRights user={rights} onDone={() => setRights(null)} />}
      {closing && <CloseAccount user={closing} onDone={() => setClosing(null)} />}
    </Card>
  );
}

function UserActions({ user, onLink, onSignOut, onClose, onAdmin }: { user: User; onLink: () => void; onSignOut: () => void; onClose: () => void; onAdmin: () => void }) {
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
      {(user.is_active || user.is_admin) && (
        <Button size="sm" variant="ghost" onClick={onAdmin} aria-label={user.is_admin ? t('Take the admin rights of {0}', user.username) : t('Make {0} an admin', user.username)}>
          <ShieldCheck aria-hidden className="size-4" /> {user.is_admin ? t('Take admin rights') : t('Make admin')}
        </Button>
      )}
      {user.is_active && (
        <>
          <Button size="sm" variant="ghost" onClick={onLink} aria-label={t('Password link for {0}', user.username)}>
            <KeyRound aria-hidden className="size-4" /> {t('Password link')}
          </Button>
          <Button size="sm" variant="ghost" onClick={onSignOut} aria-label={t('Sign {0} out everywhere', user.username)}>
            <LogOut aria-hidden className="size-4" /> {t('End sessions')}
          </Button>
        </>
      )}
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

function AdminRights({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const set = useSetAdmin();
  const admin = !user.is_admin;
  const confirm = () =>
    set.mutate(
      { username: user.username, admin },
      {
        onSuccess: () => {
          toast(admin ? t('{0} is a platform admin.', user.username) : t('{0} is no platform admin any more.', user.username), 'success');
          onDone();
        },
      },
    );
  return (
    <Modal title={admin ? t('Make {0} an admin?', user.username) : t('Take the admin rights of {0}?', user.username)} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{admin ? t('An admin manages the people, the providers and the settings of the whole platform.') : t('The user keeps the team roles and loses the platform pages at once.')}</p>
        {set.error && <ErrorState error={set.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button variant="primary" busy={set.isPending} onClick={confirm}>
            <ShieldCheck aria-hidden className="size-4" /> {admin ? t('Make admin') : t('Take admin rights')}
          </Button>
        </div>
      </div>
    </Modal>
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

/** The admin makes the link; only the user sets and knows the password. */
function PasswordLink({ user, onDone }: { user: User; onDone: () => void }) {
  const make = useMakePasswordLink();
  return (
    <Modal title={t('Password link for {0}', user.username)} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('The user opens the link and sets a password. You do not see it. The link works one time, for 24 hours.')}</p>
        <p>{t('Until then the old password works. The user sees that you made a link and can cancel it.')}</p>
        {make.error && <ErrorState error={make.error} />}
        {make.data ? (
          <CopyLink link={appUrl(`password/${make.data.token}`)} />
        ) : (
          <div className="flex justify-end gap-2">
            <Button onClick={onDone}>{t('Cancel')}</Button>
            <Button variant="primary" busy={make.isPending} onClick={() => make.mutate(user.username)}>
              <KeyRound aria-hidden className="size-4" /> {t('Make link')}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function SignOut({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const end = useSignUserOut();
  const confirm = () =>
    end.mutate(user.username, {
      onSuccess: () => {
        toast(t('{0} is signed out everywhere.', user.username), 'success');
        onDone();
      },
    });
  return (
    <Modal title={t('Sign {0} out everywhere?', user.username)} onClose={onDone}>
      <div className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('For a lost computer, for example. The user signs in again with the same password. The API keys still work. If somebody else knows the password, deactivate the account.')}</p>
        {end.error && <ErrorState error={end.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onDone}>{t('Cancel')}</Button>
          <Button variant="primary" busy={end.isPending} onClick={confirm}>
            <LogOut aria-hidden className="size-4" /> {t('Sign out everywhere')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
