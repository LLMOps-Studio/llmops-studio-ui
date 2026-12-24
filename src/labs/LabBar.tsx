import type { ReactNode } from 'react';
import { StateBar, type StateTone } from '../components/ui';
import { t } from '../i18n';

export interface LabState {
  text: string;
  tone: StateTone;
  line: ReactNode;
}

interface LabBarProps {
  busy: boolean;
  /** Why it cannot run yet. */
  missing?: string | null;
  /** What the last run gave. */
  result?: LabState | null;
  ready: string;
  children: ReactNode;
}

/** The state line of a lab: ready, incomplete, running or the result, with its Run buttons. */
export function LabBar({ busy, missing, result, ready, children }: LabBarProps) {
  const state: LabState = busy
    ? { text: t('RUNNING'), tone: 'wait', line: '' }
    : missing
      ? { text: t('INCOMPLETE'), tone: 'wait', line: missing }
      : (result ?? { text: t('READY'), tone: 'none', line: ready });
  return (
    <StateBar label={t('State')} state={state.text} tone={state.tone} line={state.line}>
      {children}
    </StateBar>
  );
}
