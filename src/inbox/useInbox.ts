import { useFleet, useSystemStatus } from '../api/queries';
import { useAccess } from '../auth/session';
import { Inbox, type InboxItem } from './Inbox';

/** The inbox of the selected project; null while it loads. */
export function useInbox(): InboxItem[] | null {
  const access = useAccess();
  const fleet = useFleet();
  const system = useSystemStatus();
  if (!access || fleet.isPending) return null;
  return Inbox.of(fleet.data ?? [], system.data, access);
}
