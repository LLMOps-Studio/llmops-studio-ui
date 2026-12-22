import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import type { InvitePreview, Me } from '../api/types';
import { ME_KEY } from '../auth/session';
import { Button, Spinner, TextField } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';
import { formatDate } from '../lib/format';
import { t } from '../i18n';
import { LanguageButton } from '../i18n/LanguageButton';
import { LoginBackdrop } from './LoginPage';
import { LoginShowcase } from './LoginShowcase';

/** Sign-up with a team invite link: the person picks a username and a password. */
export function JoinPage() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const preview = useQuery({
    queryKey: ['invite', token],
    queryFn: async (): Promise<InvitePreview | null> => (await api.GET('/api/v1/invites/{token}', { params: { path: { token } } })).data ?? null,
    retry: false,
  });
  const join = useMutation({
    mutationFn: async () =>
      (
        await api.POST('/api/v1/invites/{token}/accept', {
          params: { path: { token } },
          body: { username, display_name: displayName, password },
        })
      ).data as Me,
    onSuccess: (me) => {
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, me);
    },
  });

  if (join.isSuccess) return <Navigate to={HOME_PATH} replace />;

  const mismatch = repeat.length > 0 && repeat !== password;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!mismatch) join.mutate();
  };
  const error = join.error instanceof ApiError ? join.error : null;
  const message =
    error?.status === 409
      ? t('This username is taken. Pick another one.')
      : error?.status === 429
        ? t('Too many failed attempts. Wait a few minutes, then try again.')
        : error?.status === 422
          ? t('Check the fields: the username uses lowercase letters, digits, dots, dashes or underscores, and the password has at least 12 characters.')
          : error?.message;

  return (
    <div className="flex min-h-screen flex-wrap bg-canvas">
      <LoginShowcase />
      <main className="relative flex min-h-screen flex-[1_1_440px] flex-col items-center justify-center gap-5 overflow-hidden px-6 py-12 sm:px-8">
        <LoginBackdrop />
        <div className="absolute top-5 right-5">
          <LanguageButton />
        </div>
        <div className="relative w-full max-w-sm space-y-4 rounded-2xl border border-line bg-[var(--eb-glass)] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {preview.isPending ? (
            <Spinner />
          ) : !preview.data ? (
            <div className="space-y-3">
              <h1 className="text-2xl font-semibold text-ink">{t('This link does not work')}</h1>
              <p className="text-sm text-ink-muted">{t('The link is wrong, expired, revoked or used up. Ask your team lead for a new link.')}</p>
              <Link to="/login" className="text-sm font-semibold text-link underline underline-offset-2">
                {t('Go to sign in')}
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-2xl font-semibold text-ink">{t('Join {0}', preview.data.team_name)}</h1>
                <p className="text-sm text-ink-muted">
                  {t('You join as {0}', preview.data.role)}
                  {preview.data.project_name && t(', and as {0} in project {1}', preview.data.project_role ?? '', preview.data.project_name)}
                  {'. '}
                  {t('The link works until {0}.', formatDate(preview.data.expires_at))}
                </p>
              </div>
              <TextField
                label={t('Username')}
                autoComplete="username"
                required
                pattern="[a-z0-9][a-z0-9._\-]{1,63}"
                hint={t('Lowercase letters, digits, dots, dashes and underscores.')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <TextField label={t('Display name')} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              <TextField
                label={t('Password')}
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                hint={t('At least 12 characters.')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <TextField
                label={t('Password again')}
                type="password"
                autoComplete="new-password"
                required
                error={mismatch ? t('The passwords are not the same.') : undefined}
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
              {message && (
                <p role="alert" className="text-sm text-fail">
                  {message}
                </p>
              )}
              <Button type="submit" variant="primary" className="h-11 w-full text-[15px]" busy={join.isPending} disabled={mismatch}>
                {t('Create account')}
              </Button>
              <p className="text-center text-xs text-ink-muted">
                {t('Do you have an account?')}{' '}
                <Link to="/login" className="font-semibold text-link underline underline-offset-2">
                  {t('Sign in')}
                </Link>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
