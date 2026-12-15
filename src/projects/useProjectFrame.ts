import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useProjects } from '../api/queries';
import type { Me } from '../api/types';
import type { ProjectChoice } from './ProjectContext';
import { ProjectSelection, projectSelection } from './selection';

/**
 * The project of the signed-in frame: `?project=` of the URL, else the
 * last choice of the user, else the user's personal project (else the
 * first one). The URL then
 * gets the project, so a copied link opens the same project.
 */
export function useProjectFrame(me: Me | null | undefined): ProjectChoice {
  const [params, setParams] = useSearchParams();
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
    if (fromUrl !== selected) {
      setParams(
        (current) => {
          current.set(ProjectSelection.PARAM, selected);
          return current;
        },
        { replace: true },
      );
    }
  }, [username, selected, fromUrl, setParams]);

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
