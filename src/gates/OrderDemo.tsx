import { Play } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { GateSteps, STEP_NAMES } from './GateSteps';

const STEP_MS = 1100;

/** The order of a gate; a button plays it once. With `bar` the button is in the bar and each step is a card. */
export function OrderDemo({ what, bar }: { what?: string[]; bar?: (play: ReactNode) => ReactNode }) {
  // 0: at rest; 1–4: the step that runs; 5: all done.
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at === 0) return undefined;
    const timer = window.setTimeout(() => setAt(at === 5 ? 0 : at + 1), at === 5 ? 1600 : STEP_MS);
    return () => window.clearTimeout(timer);
  }, [at]);
  const texts = what ?? [
    t('Questions with known answers, from the dataset.'),
    t('The new version answers each row. The live version too, to compare.'),
    t('All checks read the same answers. No check waits for another.'),
    t('All checks pass: PASS. One fails: FAIL. Too few rows: NOT ENOUGH DATA.'),
  ];
  const play = (
    <Button size={bar ? 'md' : 'sm'} disabled={at !== 0} onClick={() => setAt(1)}>
      <Play aria-hidden className="size-4" /> {t('Show the order')}
    </Button>
  );
  const steps = (
    <GateSteps
      cards={bar !== undefined}
      title={t('The order of a gate')}
      steps={STEP_NAMES.map((name, index) => ({ name, what: texts[index], state: at > index + 1 ? 'done' : at === index + 1 ? 'runs' : 'waits' }))}
      actions={bar ? undefined : play}
    />
  );
  return (
    <>
      {bar?.(play)}
      {steps}
    </>
  );
}
