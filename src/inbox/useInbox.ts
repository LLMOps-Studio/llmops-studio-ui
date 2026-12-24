import { useFleet, useSystemStatus } from '../api/queries';
import { useAccess } from '../auth/session';
import { Inbox, type InboxItem } from './Inbox';

/** The inbox of the selected project, for this user or for the whole team; null while it loads. */
export function useInbox(team = false): InboxItem[] | null {
  const access = useAccess();
  const fleet = useFleet();
  const system = useSystemStatus();
  if (!access || fleet.isPending) return null;
  return Inbox.of(fleet.data ?? [], system.data, team ? null : access);
}
