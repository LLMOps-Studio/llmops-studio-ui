import { createContext, useContext } from 'react';
import { useProjects } from '../api/queries';
import type { Project } from '../api/types';
import { useAccess } from '../auth/session';
import { ProjectSelection } from './selection';

export interface ProjectChoice {
  /** A project slug, `ProjectSelection.ALL`, or null before the first choice. */
  selected: string | null;
  select: (project: string) => void;
}

export const ProjectContext = createContext<ProjectChoice>({ selected: null, select: () => undefined });

export function useProjectChoice(): ProjectChoice {
  return useContext(ProjectContext);
}

/** The selected project, or null for "All projects". */
export function useSelectedProject(): string | null {
  const { selected } = useProjectChoice();
  return selected === ProjectSelection.ALL ? null : selected;
}

/**
 * Projects where the user may do `permission`: the choices of a form that
 * writes. The selected project comes first.
 */
export function useWritableProjects(permission: string): Project[] {
  const projects = useProjects();
  const access = useAccess();
  const selected = useSelectedProject();
  const writable = (projects.data ?? []).filter((project) => access?.canIn(permission, project.team ?? null, project.slug));
  return [...writable].sort((a, b) => Number(b.slug === selected) - Number(a.slug === selected));
}

/**
 * The project that a write without a project goes to: the selected one,
 * or with "All projects" the user's personal project (as the API does).
 */
export function useWriteProject(): Project | undefined {
  const projects = useProjects();
  const access = useAccess();
  const selected = useSelectedProject();
  if (selected !== null) return projects.data?.find((project) => project.slug === selected);
  return projects.data?.find((project) => project.kind === 'personal' && access?.teamOf(project.slug) === null);
}

/** May the user do `permission` in the project that writes go to? */
export function useCanWrite(permission: string): boolean {
  const project = useWriteProject();
  const access = useAccess();
  return project !== undefined && !project.archived && (access?.canIn(permission, project.team ?? null, project.slug) ?? false);
}
