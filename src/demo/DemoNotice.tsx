import { Play } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { t } from '../i18n';

const ScenarioPlayer = lazy(async () => ({ default: (await import('./ScenarioPlayer')).ScenarioPlayer }));

/** The strip over the top bar of the demo build: what it is, and the recorded runs. */
export function DemoNotice() {
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).has('play'));
  const [first] = useState(() => new URLSearchParams(window.location.search).get('play') ?? undefined);
  return (
    <>
      <div role="note" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-amber-soft px-4 py-1.5 text-center text-xs text-link">
        <span className="font-semibold">{t('Demo in your browser')}</span>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-full bg-primary-500 px-3 font-semibold text-on-primary">
          <Play aria-hidden className="size-3" /> {t('Watch a real run')}
        </button>
        <a href="https://github.com/evenbeam/evenbeam" className="underline underline-offset-2">
          {t('Install Evenbeam')}
        </a>
      </div>
      {open && (
        <Suspense fallback={null}>
          <ScenarioPlayer first={first} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
