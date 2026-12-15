import { Activity } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { ApiError } from '../api/errors';
import { useLogin, useMe } from '../auth/session';
import { Button, TextField } from '../components/ui';
import { HOME_PATH } from '../layout/navigation';

export function LoginPage() {
  const { data: me } = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const target = (location.state as { from?: string } | null)?.from ?? HOME_PATH;
  if (me) return <Navigate to={target} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate({ username, password }, { onSuccess: () => navigate(target, { replace: true }) });
  };

  const error = login.error instanceof ApiError ? login.error : null;
  const message =
    error?.status === 429
      ? 'Too many failed attempts. Wait a few minutes, then try again.'
      : error?.status === 401
        ? 'The username or the password is not correct.'
        : error?.message;

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2">
          <Activity aria-hidden className="size-5 text-primary-400" />
          <span className="font-semibold">LLMOps Studio</span>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-surface p-6">
          <h1 className="text-lg font-semibold">Sign in</h1>
          <TextField label="Username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <TextField
            label="Password"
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
          <Button type="submit" variant="primary" className="w-full" busy={login.isPending}>
            Sign in
          </Button>
        </form>
        <p className="mt-4 text-xs leading-relaxed text-ink-muted">
          The session cookie is httpOnly and SameSite=Strict. Every change sends a CSRF token. Repeated failed attempts block
          sign-in for a short time.
        </p>
      </div>
    </main>
  );
}
