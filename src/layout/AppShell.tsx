import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../auth/session';
import { ErrorState, Spinner } from '../components/ui';
import { ProjectContext } from '../projects/ProjectContext';
import { useProjectFrame } from '../projects/useProjectFrame';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

/** The signed-in frame. Without a session it sends the user to /login. */
export function AppShell() {
  const { data: me, isPending, error } = useMe();
  const location = useLocation();
  const choice = useProjectFrame(me);

  if (isPending) return <Spinner label="Checking your session" />;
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
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          {/* A new project mounts the page again: no data of the last one stays. */}
          <main key={choice.selected ?? ''} className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </ProjectContext.Provider>
  );
}

/** Content width and padding of an ordinary page. */
export function Page({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl p-6">{children}</div>;
}
