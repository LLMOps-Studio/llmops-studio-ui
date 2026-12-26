import { Navigate, Outlet, useLocation } from 'react-router';
import { useProjects } from '../api/queries';
import { useMe } from '../auth/session';
import { ErrorState, Spinner } from '../components/ui';
import { ProjectContext } from '../projects/ProjectContext';
import { useProjectFrame } from '../projects/useProjectFrame';
import { Aurora } from './Aurora';
import { DemoNotice } from '../demo/DemoNotice';
import { PasswordNotice } from './PasswordNotice';
import { TopBar } from './TopBar';
import { t } from '../i18n';

/** The signed-in frame. Without a session it sends the user to /login. */
export function AppShell() {
  const { data: me, isPending, error } = useMe();
  const location = useLocation();
  const choice = useProjectFrame(me);
  const projects = useProjects();

  if (isPending) return <Spinner label={t('Checking your session')} />;
  if (error) {
    return (
      <div className="p-6">
        <ErrorState error={error} />
      </div>
    );
  }
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <ProjectContext.Provider value={choice}>
      <div className="relative isolate flex min-h-screen flex-col">
        <Aurora />
        {import.meta.env.VITE_DEMO === '1' && <DemoNotice />}
        <TopBar />
        <PasswordNotice />
        {/* A new project mounts the page again: no data of the last one stays. */}
        <main key={choice.selected ?? ''} className="flex-1">
          {/* The page waits for its project: a page that mounts again loses what the user typed. */}
          {choice.selected === null && projects.isFetching ? <Spinner /> : <Outlet />}
        </main>
      </div>
    </ProjectContext.Provider>
  );
}

/** Content width and padding of an ordinary page. */
export function Page({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex max-w-[1328px] flex-col gap-3.5 px-4 pt-[22px] pb-10 sm:px-6">{children}</div>;
}
