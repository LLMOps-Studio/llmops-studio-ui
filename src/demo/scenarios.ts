import { t } from '../i18n';
import { Recording, type RecordedAnswer } from './Recording';

/** One moment of a scenario: a page, a sentence and what is clicked. */
export interface Step {
  say: string;
  /** The page to open first; without it the page stays. */
  path?: string;
  /** The buttons that the player clicks, by their text. */
  press?: string[];
  /** Waits until the gate that runs has a verdict. */
  gate?: boolean;
  /** Real answers of the model, shown under the sentence. */
  answers?: RecordedAnswer[];
}

export interface Scenario {
  key: string;
  title: string;
  /** The end of the story, as a verdict. */
  verdict: string;
  /** When it ran, on which model, and for how long. */
  source: string;
  gates: number[];
  steps: Step[];
}

const agent = (slug: string, query: string) => `/agents/${Recording.PROJECT}/${slug}?${query}`;
/** Three of the eleven customers that v1 refused by mistake. */
const REFUSED = ['refund-004', 'refund-017', 'refund-022'];

/** Four stories that really happened: every verdict, number and answer is from the recorded run. */
export const SCENARIOS: Scenario[] = [
  {
    key: 'prompt',
    title: t('A better prompt goes live'),
    verdict: 'PASS',
    source: t('{0} · {1} · {2} real time', '2026-12-09', 'groq-qwen3.8-27b', t('{0} min {1} s', 5, 21)),
    gates: [2, 3],
    steps: [
      { path: agent('refund-bot', 'v=1'), say: t('refund-bot answers refund questions. Its first prompt only says: answer with yes or no.') },
      { path: agent('refund-bot', 'v=1&tab=gates'), say: t('Is it good enough? The gate asks 40 questions, two times each.'), press: [t('Run gate')] },
      { say: t('The model answers 80 times. This took 2 min 40 s; you see it faster.'), gate: true },
      { say: t('29 of 40 look fine. But the model said “No” all 80 times and refused 11 customers who had the right to a refund.'), answers: Recording.answers(2, REFUSED), press: [t('Open in Studio')] },
      { say: t('The same gate as a workflow: each node shows what it gave.') },
      { path: agent('refund-bot', 'v=2'), say: t('Version 2 gives the model the rule: compare the day with 14, then the calls with 500.') },
      { path: agent('refund-bot', 'v=2&tab=gates'), say: t('The same questions, the same limits.'), press: [t('Run gate')] },
      { say: t('80 answers again, from the same model.'), gate: true },
      { say: t('40 of 40. The same customers now get the right answer.'), answers: Recording.answers(3, REFUSED) },
      { path: agent('refund-bot', 'v=2'), say: t('With a PASS it can be a candidate.'), press: [t('Make candidate'), t('Confirm')] },
      { say: t('The lead makes it live.'), press: [t('Promote to production'), t('Confirm')] },
      { path: '/fleet', say: t('v2 is live, and its proof stays with it.') },
    ],
  },
  {
    key: 'rows',
    title: t('Five rows prove nothing'),
    verdict: 'NOT ENOUGH DATA',
    source: t('{0} · {1} · {2} real time', '2026-12-15', 'llama3.2:3b', t('{0} s', 51)),
    gates: [7],
    steps: [
      { path: agent('support-bot', 'v=1&tab=datasets'), say: t('A small local model, and a dataset with only 5 questions.') },
      { path: agent('support-bot', 'v=1&tab=gates'), say: t('The gate runs as always.'), press: [t('Run gate')] },
      { say: t('10 answers from the local model. This took 51 s.'), gate: true },
      { say: t('All 5 are wrong. Mostly the model asks for more context, because the prompt does not give the rule.'), answers: Recording.answers(7, ['g1', 'g4']) },
      { say: t('The gate still gives no verdict: 5 rows are too few to prove a rate. It asks for more rows, and nothing goes live.') },
    ],
  },
  {
    key: 'code',
    title: t('A small model reviews code'),
    verdict: 'FAIL',
    source: t('{0} · {1} · {2} real time', '2026-12-15', 'llama3.2:3b', t('{0} min', 29)),
    gates: [10],
    steps: [
      { path: agent('code-reviewer', 'v=1'), say: t('This agent looks for security issues in 50 pieces of Python code.') },
      { path: agent('code-reviewer', 'v=1&tab=gates'), say: t('The gate knows the lines with an issue: 36 of them.'), press: [t('Run gate')] },
      { say: t('The review of 50 files took 29 minutes with the local model.'), gate: true },
      { say: t('It found 20 of the 36 issues. Each one that it named was real, but it missed almost half.') },
      { say: t('It was slow too: 95% of the reviews ended in 145 s, and the limit is 60 s. Six reviews failed because the lab lost its network.') },
    ],
  },
  {
    key: 'egress',
    title: t('The gateway stops a model'),
    verdict: 'ERROR',
    source: t('{0} · {1} · {2} real time', '2026-12-15', 'groq-qwen3.8-27b', t('{0} s', 4)),
    gates: [8],
    steps: [
      { path: agent('refund-bot', 'v=1'), say: t('The same agent on another day. Its model is outside, and the gateway does not allow it.') },
      { path: agent('refund-bot', 'v=1&tab=gates'), say: t('Someone starts the gate.'), press: [t('Run gate')] },
      { say: t('The gateway answers in the place of the model.'), gate: true },
      { say: t('403 for all 80 calls: no question left the machine. The gate says ERROR, and the failed node says why.') },
    ],
  },
];
