import { useOutbound } from '../api/platform';
import { useFleet, useOpenNotes, useProjects, useSystemStatus } from '../api/queries';
import { useOwnSuites } from '../api/suites';
import { useAccess } from '../auth/session';
import { useSelectedProject } from '../projects/ProjectContext';
import { Inbox, type InboxItem } from './Inbox';

/** The inbox of the selected project, for this user or for the whole team; null while it loads. */
export function useInbox(team = false): InboxItem[] | null {
  const access = useAccess();
  const fleet = useFleet();
  const system = useSystemStatus();
  const project = useSelectedProject();
  const projects = useProjects().data;
  const notes = useOpenNotes().data ?? [];
  const suites = useOwnSuites('*').data ?? [];
  const hosts = useOutbound(access?.canAdmin('platform.admin') ?? false).data ?? [];
  if (!access || fleet.isPending) return null;
  const here = <T extends { project: string }>(items: T[]) => items.filter((item) => project === null || item.project === project);
  return Inbox.of(fleet.data ?? [], system.data, team ? null : access, {
    notes: here(notes),
    suites: here(suites),
    hosts,
    teamOf: (slug) => projects?.find((item) => item.slug === slug)?.team ?? null,
  });
}
