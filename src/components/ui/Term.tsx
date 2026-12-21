import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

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
 * The small ? of a figure or a term. Pointer or keyboard focus opens a short
 * explanation that grows from the icon.
 */
export function HelpTip({ text, label, align = 'left' }: { text: ReactNode; label: string; align?: 'left' | 'right' }) {
  const id = useId();
  return (
    <span className="group/tip relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        className="grid size-4 place-items-center rounded-full border border-line-strong text-[10px] leading-none font-bold text-ink-muted transition-colors hover:border-primary-400 hover:text-primary-300 focus:border-primary-400 focus:text-primary-300"
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        className={cn(
          'pointer-events-none invisible absolute top-full z-50 mt-2 w-72 origin-top scale-95 rounded-xl border border-line-strong bg-pop p-3 text-xs font-normal leading-relaxed tracking-normal normal-case text-ink-soft opacity-0 shadow-xl transition duration-150 ease-out group-focus-within/tip:visible group-focus-within/tip:scale-100 group-focus-within/tip:opacity-100 group-hover/tip:visible group-hover/tip:scale-100 group-hover/tip:opacity-100',
          align === 'left' ? '-left-2' : '-right-2',
        )}
      >
        {text}
      </span>
    </span>
  );
}

/** A term with a hover and focus explanation. */
export function Term({ name, children }: { name: TermKey; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <HelpTip label={`What is ${String(children)}?`} text={GLOSSARY[name]} />
    </span>
  );
}
