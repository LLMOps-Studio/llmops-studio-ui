import { Navigate } from 'react-router';
import { useSystemStatus } from '../api/queries';
import { Spinner } from '../components/ui';
import { LABS } from '../layout/navigation';

/** Opens the first lab that runs; without one, the page that tells how to start them. */
export function LabsPage() {
  const status = useSystemStatus();
  if (status.isPending) return <Spinner />;
  const stopped = new Set(status.data?.labs.filter((lab) => !lab.installed).map((lab) => lab.name));
  return <Navigate replace to={LABS.find((lab) => !stopped.has(lab.lab))?.to ?? '/operate/labs'} />;
}
