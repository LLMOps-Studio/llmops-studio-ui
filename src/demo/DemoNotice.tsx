import { t } from '../i18n';

/** The strip over the top bar of the demo build: sample data, read-only, how to install. */
export function DemoNotice() {
  return (
    <div role="note" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-amber-soft px-4 py-1.5 text-center text-xs text-link">
      <span className="font-semibold">{t('Demo with sample data')}</span>
      <span>{t('Read-only: nothing leaves your browser, and no model runs.')}</span>
      <a href="https://github.com/evenbeam/evenbeam" className="font-semibold underline underline-offset-2">
        {t('Install Evenbeam')}
      </a>
    </div>
  );
}
