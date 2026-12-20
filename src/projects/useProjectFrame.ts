import { useCallback, useContext, useEffect } from 'react';
import { UNSAFE_DataRouterContext, useLocation, useSearchParams } from 'react-router';
import { useProjects } from '../api/queries';
import type { Me } from '../api/types';
import type { ProjectChoice } from './ProjectContext';
import { ProjectSelection, projectSelection } from './selection';

/**
 * The project of the signed-in frame: `?project=` of the URL, else the
 * last choice of the user, else the user's personal project (else the
 * first one). The URL then
 * gets the project, so a copied link opens the same project.
 *
 * The URL is not changed while the router loads a page: that change would
 * cancel the navigation, and the user would stay on the last page. The
 * effect reads the state of the router itself, because useNavigation()
 * can show "idle" in a render that comes before the router's own update.
 * After the navigation, the new location runs the effect again.
 */
export function useProjectFrame(me: Me | null | undefined): ProjectChoice {
  const [params, setParams] = useSearchParams();
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const { key } = useLocation();
  const projects = useProjects();
  const username = me?.username ?? '';
  const fromUrl = params.get(ProjectSelection.PARAM);
  const personal = projects.data?.find((project) => project.kind === 'personal' && project.owner === username);
  const selected = fromUrl ?? (username ? projectSelection.stored(username) : null) ?? personal?.slug ?? projects.data?.[0]?.slug ?? null;

  // Set before the page renders, so its first request has the project.
  projectSelection.current = selected;

  useEffect(() => {
    if (!username || selected === null) return;
    projectSelection.store(username, selected);
    const idle = (router?.state.navigation.state ?? 'idle') === 'idle';
    if (idle && fromUrl !== selected) {
      setParams(
        (current) => {
          current.set(ProjectSelection.PARAM, selected);
          return current;
        },
        { replace: true },
      );
    }
  }, [username, selected, fromUrl, key, router, setParams]);

  const select = useCallback(
    (project: string) =>
      setParams((current) => {
        current.set(ProjectSelection.PARAM, project);
        return current;
      }),
    [setParams],
  );
  return { selected, select };
}
