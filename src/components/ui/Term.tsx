import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useHelpIcons } from '../../onboarding/HelpIcons';
import { cn } from '../../lib/utils';
import { t } from '../../i18n';

/** Short explanations of the statistical terms on the pages. */
export const GLOSSARY = {
  wilson:
    'Wilson interval: the range that holds the true rate with 95% confidence. The gate uses its lower bound, so a small n cannot pass by luck.',
  lower:
    '95% lower bound: the pessimistic end of the Wilson interval. A check passes when this bound is at or above the threshold.',
  p95: 'p95: 95% of the calls were this fast or faster. The slowest 5% are slower. Means hide slow tails, so they are not shown.',
  determinism:
    'Determinism: the share of items that give the same answer on every rerun at temperature 0. Low determinism makes results hard to reproduce.',
  noninferiority:
    'Non-inferiority: the candidate may be at most a margin (e.g. 5 points) worse than the baseline on the same items. The gate takes the one-sided 95% lower bound of the difference; it must be above minus the margin. A wide interval gives NOT_ENOUGH_DATA with the number of items that would decide.',
  mcnemar:
    'McNemar test: compares two versions on the same items. It counts only the items where one is right and the other is wrong. The gate shows its p-value for information only.',
  holm: 'Holm correction: when a leaderboard makes several comparisons, it raises the bar for each one, so the chance of one false alarm stays at 5%. The gate does not need it: every metric must pass.',
  verdict:
    'Verdict: PASS when every check passes. FAIL when one check fails. NOT_ENOUGH_DATA when n is too small to decide; this is not a pass.',
  n: 'n: the number of items behind a figure. A figure with a small n has a wide interval.',
  faithfulness: 'Faithfulness: a judge model scores whether the answer uses only the given context (1 = fully supported).',
  judge: 'Judge: the model that scores the answers. Its calls, time and tokens are a cost of the evaluation, shown apart from the model under test.',
  digest: 'Digest: the hash of the model weights that Ollama serves under a name. `ollama pull` can change it; a gate with a new digest does not reuse an earlier result.',
  hallucination:
    'Hallucination rate: the share of answers that a judge model marks as not supported by the context. Experimental: a 3B judge is biased; treat it as a rough signal, not as a gate check.',
  ttft: 'TTFT: time to the first token of a streamed answer.',
  pareto: 'Pareto: no other configuration is both better in quality and faster at p95.',
  gatesPassed:
    'Gates passed: the gates of the last 7 days with a verdict, and how many of them gave PASS. A running gate is not counted until it ends.',
  egress:
    'Egress: where the gateway may send model calls. local-only keeps every prompt on this machine; an allowlist lets the named providers through.',
  candidate: 'Candidate: a version that waits for promotion. Only a version with a PASS gate can go to production.',
  overhead: 'Gateway overhead: the time the gateway itself adds to a call (keys, limits, logging), apart from the model.',
} as const;

export type TermKey = keyof typeof GLOSSARY;

/**
 * The small ? of a figure or a term (canvas: Fleet KPI tip). A click opens
 * a card that grows from the icon; a click outside or Escape closes it.
 * The ? menu of the top bar can hide every icon.
 */
export function HelpTip({ text, label, title, align = 'left' }: { text: ReactNode; label: string; title?: ReactNode; align?: 'left' | 'right' }) {
  const id = useId();
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const shown = useHelpIcons();
  const open = place !== null;
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!button.current?.contains(target) && !panel.current?.contains(target)) setPlace(null);
    };
    const leave = () => setPlace(null);
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setPlace(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', leave);
    window.addEventListener('scroll', leave, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', leave);
      window.removeEventListener('scroll', leave, true);
    };
  }, [open]);
  if (!shown) return null;
  const toggle = () => {
    if (open || !button.current) return setPlace(null);
    // The panel is in document.body, so no card, clip or stacking context hides it.
    const rect = button.current.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
    const wanted = align === 'left' ? rect.left - 8 : rect.right + 8 - width;
    setPlace({ top: rect.bottom + 8, left: Math.max(8, Math.min(wanted, window.innerWidth - width - 8)) });
  };
  return (
    <span className="inline-flex align-middle normal-case">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className="grid size-4 place-items-center rounded-full border border-line-strong p-0 text-[10px] leading-none font-bold text-ink-muted transition-colors hover:border-primary-500 hover:text-ink"
      >
        ?
      </button>
      {place &&
        createPortal(
          <span
            ref={panel}
            id={id}
            role="dialog"
            aria-label={typeof title === 'string' ? title : label}
            style={{ top: place.top, left: place.left, width: Math.min(PANEL_WIDTH, window.innerWidth - 16) }}
            className="eb-pop fixed z-[100] flex flex-col gap-2.5 rounded-xl border border-line-strong bg-pop p-4 text-left font-normal tracking-normal normal-case shadow-[0_12px_32px_rgba(2,6,23,.35)]"
          >
            {title && <span className="text-sm font-semibold text-strong">{title}</span>}
            <span className="text-[13px] leading-normal text-ink">{text}</span>
            <Link to="/help" className="text-[13px] text-link hover:underline" onClick={() => setPlace(null)}>
              {t('Read more')}
            </Link>
          </span>,
          document.body,
        )}
    </span>
  );
}

const PANEL_WIDTH = 340;

/** A term with an explanation behind a small ?. */
export function Term({ name, children }: { name: TermKey; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <HelpTip label={t('What is {0}?', String(children))} text={GLOSSARY[name]} />
    </span>
  );
}
