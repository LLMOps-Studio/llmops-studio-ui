import type { NightReport } from '../api/types';
import { t } from '../i18n';

const WORDS = { ran: t('ran again'), skipped: t('kept'), error: t('could not start') } as const;

/** What the last nightly check did with each live version. */
export class NightResults {
  private readonly byVersion: Map<string, NightReport['entries'][number]>;

  constructor(night: NightReport | undefined) {
    this.byVersion = new Map((night?.entries ?? []).map((entry) => [entry.version, entry]));
  }

  of(ref: string): { text: string; bad: boolean } | undefined {
    const entry = this.byVersion.get(ref);
    return entry && { text: WORDS[entry.outcome], bad: entry.outcome === 'error' };
  }
}
