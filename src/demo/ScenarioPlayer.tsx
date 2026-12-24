import { useQueryClient } from '@tanstack/react-query';
import { Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { recording, Recording } from './Recording';
import { SCENARIOS, type Scenario } from './scenarios';

interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
}

const POINT_MS = 1100;
const WAIT_MS = 6000;

/** Time to read a sentence and the answers under it. */
function readingTime(scenario: Scenario, index: number): number {
  const { say, answers } = scenario.steps[index];
  return 1500 + say.length * 42 + (answers?.length ?? 0) * 1300;
}

function find(label: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('main button, main a')].find((element) => element.textContent?.trim() === label && !(element as HTMLButtonElement).disabled);
}

/** Plays a recorded run on the pages of the app: it opens them and clicks the real buttons. */
export function ScenarioPlayer({ onClose, first }: { onClose: () => void; first?: string }) {
  const [scenario, setScenario] = useState<Scenario | null>(() => SCENARIOS.find((item) => item.key === first) ?? null);
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [paused, setPaused] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const navigate = useNavigate();
  const queries = useQueryClient();
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const skip = useRef(false);

  const start = useCallback(
    (next: Scenario) => {
      recording.reset(next.gates);
      void queries.resetQueries();
      setPaused(false);
      setIndex(0);
      setRound((current) => current + 1);
      setScenario(next);
    },
    [queries],
  );
  const started = useRef(false);
  useEffect(() => {
    if (scenario && !started.current) recording.reset(scenario.gates);
    started.current = true;
  }, [scenario]);

  useEffect(() => {
    if (!scenario) return undefined;
    let live = true;
    const step = scenario.steps[index];
    /** Waits, also while the player is paused; Next ends the wait. */
    const wait = async (ms: number, until?: () => boolean) => {
      let left = ms;
      while (live && left > 0 && !skip.current && !until?.()) {
        await new Promise((resolve) => window.setTimeout(resolve, 100));
        if (!pausedRef.current) left -= 100;
      }
    };
    const press = async (label: string) => {
      await wait(WAIT_MS, () => find(label) !== undefined);
      if (!find(label)) await new Promise((resolve) => window.setTimeout(resolve, 1500));
      const target = find(label);
      if (!live || !target) return;
      target.scrollIntoView({ block: 'center' });
      await new Promise((resolve) => window.setTimeout(resolve, 120));
      const box = target.getBoundingClientRect();
      setSpot({ left: box.left, top: box.top, width: box.width, height: box.height });
      await wait(POINT_MS);
      setSpot(null);
      if (live) find(label)?.click();
    };
    const play = async () => {
      // A strict-mode render or a fast Next ends this run before it does anything.
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      if (!live) return;
      skip.current = false;
      if (step.path) await navigate(`${step.path}${step.path.includes('?') ? '&' : '?'}project=${Recording.PROJECT}`);
      window.scrollTo({ top: 0 });
      if (step.gate) {
        await wait(60_000, () => recording.last?.verdict != null);
        await wait(1200);
      } else {
        await wait(readingTime(scenario, index));
      }
      for (const label of step.press ?? []) await press(label);
      if (step.press) await wait(700);
      if (live && index < scenario.steps.length - 1) setIndex(index + 1);
      else if (live) setPaused(true);
    };
    void play();
    return () => {
      live = false;
      setSpot(null);
    };
  }, [scenario, index, round, navigate]);

  const last = scenario !== null && index === scenario.steps.length - 1;
  const step = scenario?.steps[index];
  return (
    <>
      {spot && <span aria-hidden className="eb-beckon pointer-events-none fixed z-50 rounded-lg border-2 border-primary-500" style={{ left: spot.left - 4, top: spot.top - 4, width: spot.width + 8, height: spot.height + 8 }} />}
      <section aria-label={t('Recorded runs')} className="eb-pop fixed inset-x-3 bottom-4 z-40 mx-auto flex max-h-[70vh] max-w-[760px] flex-col gap-3 overflow-y-auto rounded-2xl border border-line-strong bg-pop p-4 shadow-2xl">
        <header className="flex items-center gap-3">
          <h2 className="text-[15px] font-semibold text-strong">{scenario?.title ?? t('Choose a run that really happened')}</h2>
          {scenario && <span className="hidden text-xs text-ink-muted sm:inline">{scenario.source}</span>}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={onClose} aria-label={t('Close')}>
            <X aria-hidden className="size-4" />
          </Button>
        </header>
        {!scenario && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {SCENARIOS.map((item) => (
              <li key={item.key}>
                <button type="button" onClick={() => start(item)} className="flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-xl border border-line-strong bg-well p-3.5 text-left hover:border-primary-500">
                  <span className="text-sm font-semibold text-strong">{item.title}</span>
                  <VerdictBadge verdict={item.verdict.replaceAll(' ', '_')} />
                  <span className="text-xs text-ink-muted">{item.source}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {scenario && step && (
          <>
            <p role="status" className="text-sm leading-normal text-ink">
              {step.say}
            </p>
            {step.answers && (
              <ul className="flex flex-col gap-1.5">
                {step.answers.map((answer) => (
                  <li key={answer.question} className="grid gap-x-4 gap-y-0.5 rounded-lg bg-well px-3 py-2 text-xs sm:grid-cols-[1fr_auto]">
                    <span className="text-ink-soft">{answer.question}</span>
                    <span className="font-mono text-ink-muted">{t('right answer: {0}', answer.expected)}</span>
                    <span className={cn('font-mono sm:col-span-2', answer.right ? 'text-pass' : 'text-fail')}>
                      {answer.right ? '✓' : '✗'} {answer.answer}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <footer className="flex flex-wrap items-center gap-2">
              <span role="img" aria-label={t('Step {0} of {1}', index + 1, scenario.steps.length)} className="flex flex-1 gap-1">
                {scenario.steps.map((item, at) => (
                  <span key={item.say} className={cn('h-1 min-w-2 flex-1 rounded-full', at < index ? 'bg-pass-bar' : at === index ? 'bg-primary-500' : 'bg-line-strong')} />
                ))}
              </span>
              {last ? (
                <Button size="sm" onClick={() => start(scenario)}>
                  <RotateCcw aria-hidden className="size-4" /> {t('Play again')}
                </Button>
              ) : (
                <>
                  <Button size="sm" onClick={() => setPaused(!paused)}>
                    {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />} {paused ? t('Play') : t('Pause')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPaused(false);
                      skip.current = true;
                    }}
                  >
                    <SkipForward aria-hidden className="size-4" /> {t('Next')}
                  </Button>
                </>
              )}
              <Button size="sm" variant={last ? 'primary' : 'ghost'} onClick={() => setScenario(null)}>
                {t('Other runs')}
              </Button>
            </footer>
          </>
        )}
      </section>
    </>
  );
}
