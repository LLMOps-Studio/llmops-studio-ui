import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import type { Me, PasswordLinkPreview } from '../api/types';
import { ME_KEY } from '../auth/session';
import { Button, Spinner, TextField } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';
import { formatDate } from '../lib/format';
import { t } from '../i18n';
import { LanguageButton } from '../i18n/LanguageButton';
import { LoginBackdrop } from './LoginPage';
import { LoginShowcase } from './LoginShowcase';
import { MIN_PASSWORD } from './ProfilePage';

/** A user sets the own password with a link that an admin made. */
export function PasswordPage() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const link = useQuery({
    queryKey: ['password-link', token],
    queryFn: async (): Promise<PasswordLinkPreview | null> => (await api.GET('/api/v1/password-links/{token}', { params: { path: { token } } })).data ?? null,
    retry: false,
  });
  const save = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/password-links/{token}', { params: { path: { token } }, body: { password } })).data as Me,
    onSuccess: (me) => {
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, me);
    },
  });

  if (save.isSuccess) return <Navigate to={HOME_PATH} replace />;

  const mismatch = repeat.length > 0 && repeat !== password;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!mismatch) save.mutate();
  };
  const message = save.error instanceof ApiError && save.error.status === 429 ? t('Too many failed attempts. Wait a few minutes, then try again.') : save.error?.message;

  return (
    <div className="flex min-h-screen flex-wrap bg-canvas">
      <LoginShowcase />
      <main className="relative flex min-h-screen flex-[1_1_440px] flex-col items-center justify-center gap-5 overflow-hidden px-6 py-12 sm:px-8">
        <LoginBackdrop />
        <div className="absolute top-5 right-5">
          <LanguageButton />
        </div>
        <div className="relative w-full max-w-sm space-y-4 rounded-2xl border border-line bg-[var(--eb-glass)] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {link.isPending ? (
            <Spinner />
          ) : !link.data ? (
            <div className="space-y-3">
              <h1 className="text-2xl font-semibold text-ink">{t('This link does not work')}</h1>
              <p className="text-sm text-ink-muted">{t('The link is wrong, expired, cancelled or used. Ask your admin for a new link.')}</p>
              <Link to="/login" className="text-sm font-semibold text-link underline underline-offset-2">
                {t('Go to sign in')}
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-2xl font-semibold text-ink">{link.data.first ? t('Welcome, {0}', link.data.username) : t('New password for {0}', link.data.username)}</h1>
                <p className="text-sm text-ink-muted">
                  {link.data.first ? t('Set your password. Nobody else sees it.') : t('Your old password works until you save a new one. Then your other devices are signed out.')}{' '}
                  {t('The link works until {0}.', formatDate(link.data.expires_at))}
                </p>
              </div>
              {/* For the password manager of the browser. */}
              <input type="text" name="username" autoComplete="username" readOnly hidden value={link.data.username} />
              <TextField
                label={t('New password')}
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD}
                hint={t('At least 12 characters.')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <TextField
                label={t('Password again')}
                type="password"
                autoComplete="new-password"
                required
                error={mismatch ? t('The passwords are not the same.') : undefined}
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
              />
              {message && (
                <p role="alert" className="text-sm text-fail">
                  {message}
                </p>
              )}
              <Button type="submit" variant="primary" className="h-11 w-full text-[15px]" busy={save.isPending} disabled={mismatch}>
                {t('Save and sign in')}
              </Button>
              {!link.data.first && (
                <p className="text-center text-xs text-ink-muted">
                  {t('Do you want to keep the old password? Close this page.')}
                </p>
              )}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
