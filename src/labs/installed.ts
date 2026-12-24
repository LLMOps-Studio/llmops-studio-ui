import { useMemo } from 'react';
import { useSystemStatus } from '../api/queries';

/**
 * Which labs run in this deployment (GET /system/status). Until the status
 * is known, or when studio-core reports no labs, every lab counts as
 * installed: hiding a lab by mistake is worse than showing one.
 */
export function useInstalledLabs() {
  const { data } = useSystemStatus();
  // The same object until the status changes: pages use it in their effects.
  return useMemo(() => {
    const labs = data?.labs ?? [];
    const missing = new Set(labs.filter((lab) => !lab.installed).map((lab) => lab.name));
    return {
      isInstalled: (lab: string | null | undefined) => !lab || !missing.has(lab),
      profileOf: (lab: string) => labs.find((item) => item.name === lab)?.profile ?? `lab-${lab}`,
    };
  }, [data?.labs]);
}
