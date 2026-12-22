import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { ApiError } from '../api/errors';
import { useLogin, useMe } from '../auth/session';
import { BrandMark, Button, TextField } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';
import { Theme, useTheme } from '../theme/theme';
import { LoginShowcase } from './LoginShowcase';
import { t } from '../i18n';
import { LanguageButton } from '../i18n/LanguageButton';

/** Sign-in: the brand panel with motion on the left, the form on the right. */
export function LoginPage() {
  const { data: me } = useMe();
  const login = useLogin();
  const location = useLocation();
  const theme = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const target = (location.state as { from?: string } | null)?.from ?? HOME_PATH;
  if (me) return <Navigate to={target} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // After the sign-in, the session query has the user: <Navigate> above leaves.
    login.mutate({ username, password });
  };

  const error = login.error instanceof ApiError ? login.error : null;
  const message =
    error?.status === 429
      ? t('Too many failed attempts. Wait a few minutes, then try again.')
      : error?.status === 401
        ? t('The username or the password is not correct.')
        : error?.message;

  return (
    <div className="flex min-h-screen flex-wrap bg-canvas">
      <LoginShowcase />
      <main className="relative flex min-h-screen flex-[1_1_440px] flex-col items-center justify-center gap-5 overflow-hidden px-8 py-12">
        <LoginBackdrop />
        <div className="absolute top-5 right-5">
          <LanguageButton />
        </div>
        <div className="relative flex items-center gap-2 lg:hidden">
          <BrandMark className="size-6 text-ink" />
          <span className="font-semibold text-ink">Evenbeam</span>
        </div>
        <form
          onSubmit={submit}
          className="relative w-full max-w-sm space-y-4 rounded-2xl border border-line bg-[var(--eb-glass)] p-8 shadow-2xl backdrop-blur-xl"
        >
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold text-ink">{t('Sign in')}</h1>
            <p className="text-sm text-ink-muted">{t('Welcome back. No account yet? Ask your team lead for an invite link.')}</p>
          </div>
          {LoginPage.DEMO && (
            <div className="space-y-2.5 rounded-xl border border-primary-500/40 bg-amber-soft p-3">
              <p className="text-xs text-link">{t('This is the demo with sample data. It needs no username or password.')}</p>
              <Button type="button" variant="primary" className="h-10 w-full" busy={login.isPending} onClick={() => login.mutate({ username: 'demo', password: 'demo' })}>
                {t('Open the demo')}
              </Button>
            </div>
          )}
          <TextField label={t('Username')} autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <TextField
            label={t('Password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {message && (
            <p role="alert" className="text-sm text-fail">
              {message}
            </p>
          )}
          <Button type="submit" variant="primary" className="h-11 w-full text-[15px]" busy={login.isPending}>
            {t('Sign in')}
          </Button>
          <p className="text-xs leading-relaxed text-ink-muted">
            {t('The session cookie is httpOnly and SameSite=Strict. Every change sends a CSRF token. Repeated failed attempts block sign-in for a short time.')}
          </p>
        </form>
        <button
          type="button"
          onClick={() => Theme.toggle()}
          className="relative h-8 rounded-full border border-line-strong px-3 text-xs text-ink-muted hover:text-ink"
        >
          {theme === 'dark' ? t('Light theme') : t('Dark theme')}
        </button>
      </main>
    </div>
  );
}

/** The demo build on GitHub Pages: any sign-in opens the sample data. */
LoginPage.DEMO = import.meta.env.VITE_DEMO === '1';

/** Behind the form: a dot texture, two drifting lights and small rising squares. */
export function LoginBackdrop() {
  const sparks = [
    { x: '12%', size: 6, color: 'var(--eb-amber)', duration: 16, delay: 0 },
    { x: '28%', size: 4, color: 'var(--eb-amber-light)', duration: 22, delay: -8 },
    { x: '47%', size: 5, color: 'var(--eb-amber)', duration: 19, delay: -3 },
    { x: '66%', size: 4, color: '#a5b4fc', duration: 24, delay: -12 },
    { x: '81%', size: 6, color: 'var(--eb-amber-light)', duration: 17, delay: -6 },
    { x: '92%', size: 3, color: 'var(--eb-amber)', duration: 21, delay: -15 },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-0"
        style={{ backgroundImage: 'radial-gradient(var(--eb-line-strong) 1.2px, transparent 1.2px)', backgroundSize: '22px 22px', opacity: 0.6 }}
      />
      <div
        className="eb-motion absolute -top-36 -right-40 size-[520px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--eb-aurora-2), transparent 68%)', animation: 'eb-float 14s ease-in-out infinite' }}
      />
      <div
        className="eb-motion absolute -bottom-44 -left-36 size-[560px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--eb-aurora-1), transparent 68%)', animation: 'eb-float 18s ease-in-out -5s infinite reverse' }}
      />
      {sparks.map((spark) => (
        <span
          key={spark.x}
          className="eb-motion absolute -bottom-2.5 rounded-[2px]"
          style={{
            left: spark.x,
            width: spark.size,
            height: spark.size,
            background: spark.color,
            animation: `eb-rise ${spark.duration}s linear ${spark.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
