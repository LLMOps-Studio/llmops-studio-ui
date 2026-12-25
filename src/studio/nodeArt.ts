import { t } from '../i18n';

type Motion = 'in' | 'move' | 'grow' | 'rise' | 'pop';

/** One part of a node picture, in a box of 148 x 34 px. */
export interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  motion: Motion;
  delay: number;
  text?: string;
  ink?: string;
}

const GREEN = '#4ade80';
const RED = '#f87171';
const BLUE = '#60a5fa';
const VIOLET = '#a78bfa';
const AMBER = '#f59e0b';
const PINK = '#f472b6';
const GREY = '#64748b';
const WELL = 'var(--eb-well)';
const INK = 'var(--eb-text)';
const MUTED = 'var(--eb-text-muted)';
const BAND = 'var(--eb-line-strong)';

type Row = [x: number, y: number, w: number, h: number, fill: string, motion: Motion, delay: number, text?: string, ink?: string];

const yes = (): Row => [122, 7, 20, 20, '#14532d', 'pop', 1, '✓', '#bbf7d0'];
const alarm = (): Row => [122, 7, 20, 20, '#7f1d1d', 'pop', 1.1, '!', '#fecaca'];
const chat = (first: string, second: string): Row[] => [
  [0, 0, 88, 15, '#1e3a5f', 'in', 0, first, '#dbeafe'],
  [60, 18, 88, 15, '#14532d', 'in', 1, second, '#bbf7d0'],
];
const code = (): Row[] => [[0, 2, 108, 6, GREY, 'in', 0], [0, 14, 84, 6, AMBER, 'in', 0.8], [0, 26, 96, 6, GREY, 'in', 0.2], alarm()];
const bars = (heights: number[], best: number): Row[] => heights.map((h, i): Row => [i * 19, 34 - h, 13, h, i === best ? AMBER : BLUE, 'rise', i * 0.1]);

/** The picture of each node type: what it does, drawn. */
const ART: Record<string, Row[]> = {
  dataset_loader: [[0, 2, 148, 7, BLUE, 'in', 0], [0, 13, 148, 7, BLUE, 'in', 0.3], [0, 24, 148, 7, BLUE, 'in', 0.6]],
  model_ref: [[34, 9, 12, 3, PINK, 'grow', 0.5], [34, 22, 12, 3, PINK, 'grow', 0.5], [48, 4, 52, 26, '#4a1d3b', 'pop', 0, 'LLM', '#fbcfe8'], [102, 9, 12, 3, PINK, 'grow', 0.8], [102, 22, 12, 3, PINK, 'grow', 0.8]],
  prompt_template: [[0, 8, 58, 18, WELL, 'in', 0, 'Answer:', INK], [64, 8, 78, 18, '#3b1f5c', 'move', 0.6, '{question}', '#e9d5ff']],
  generate: [[0, 12, 44, 10, BLUE, 'in', 0], [55, 10, 14, 14, AMBER, 'pop', 0.5], [80, 7, 68, 7, VIOLET, 'grow', 0.9], [80, 19, 46, 7, VIOLET, 'grow', 1.3]],
  retrieve: [[0, 12, 40, 10, BLUE, 'in', 0], [54, 2, 94, 8, GREY, 'in', 0.3], [54, 13, 94, 8, AMBER, 'pop', 0.8], [54, 24, 94, 8, GREY, 'in', 0.5]],
  match_scorer: [[0, 8, 44, 18, WELL, 'in', 0, 'yes', INK], [47, 8, 18, 18, 'transparent', 'pop', 0.6, '=', MUTED], [68, 8, 44, 18, WELL, 'in', 0.3, 'yes', INK], yes()],
  schema_check: [[0, 7, 34, 20, WELL, 'in', 0, '{ }', INK], [44, 1, 78, 8, GREY, 'grow', 0.3], [44, 13, 60, 8, GREY, 'grow', 0.5], [44, 25, 70, 8, GREY, 'grow', 0.7], [132, 1, 9, 9, GREEN, 'pop', 0.8], [132, 13, 9, 9, GREEN, 'pop', 1], [132, 25, 9, 9, RED, 'pop', 1.2]],
  determinism_check: [[0, 5, 116, 9, VIOLET, 'grow', 0], [0, 20, 116, 9, VIOLET, 'grow', 0.6], [126, 8, 18, 18, 'transparent', 'pop', 1.1, '=', GREEN]],
  latency_profile: [...bars([6, 8, 9, 11, 14, 17, 22, 27], 6), [0, 1, 148, 2, RED, 'grow', 1]],
  faithfulness: [[0, 2, 100, 8, VIOLET, 'grow', 0], [0, 20, 70, 10, AMBER, 'pop', 0.6], [20, 10, 2, 10, MUTED, 'rise', 0.4], yes()],
  findings_scorer: [[0, 3, 84, 8, AMBER, 'in', 0], [0, 20, 84, 8, AMBER, 'in', 0.3], [96, 2, 10, 10, GREEN, 'pop', 0.8], [96, 19, 10, 10, RED, 'pop', 1.1]],
  compare_paired: [[0, 5, 96, 9, GREY, 'grow', 0], [0, 20, 118, 9, GREEN, 'grow', 0.6], [96, 1, 2, 32, RED, 'in', 1]],
  gate: [[0, 14, 148, 6, BAND, 'in', 0], [96, 14, 40, 6, GREEN, 'move', 0.5], [84, 6, 2, 22, RED, 'in', 0.2]],
  report: [[50, 0, 48, 34, WELL, 'pop', 0], [57, 6, 34, 4, GREY, 'grow', 0.4], [57, 14, 26, 4, GREY, 'grow', 0.6], [57, 23, 16, 5, GREEN, 'grow', 0.9]],
  rag_benchmark: bars([10, 18, 14, 28, 20, 24, 12, 16], 3),
  prompt_evaluate: [[0, 1, 90, 8, GREY, 'grow', 0.2], [0, 13, 140, 8, AMBER, 'grow', 0.5], [0, 25, 64, 8, GREY, 'grow', 0.8]],
  prompt_run: [[0, 9, 48, 16, '#3b1f5c', 'in', 0, 'prompt', '#e9d5ff'], [60, 1, 80, 7, VIOLET, 'grow', 0.5], [60, 13, 80, 7, VIOLET, 'grow', 0.8], [60, 25, 80, 7, VIOLET, 'grow', 1.1]],
  schema_extract: [[0, 7, 54, 6, GREY, 'in', 0], [0, 19, 38, 6, GREY, 'in', 0.2], [66, 0, 82, 15, '#3b2a0a', 'move', 0.7, 'category', '#fcd34d'], [66, 18, 82, 15, '#3b2a0a', 'move', 1.1, 'priority', '#fcd34d']],
  schema_probe: [[0, 2, 36, 30, WELL, 'in', 0, '∅', INK], [50, 9, 98, 17, '#14532d', 'pop', 0.9, 'no answer', '#bbf7d0']],
  memory_chat: chat('I am Dana', 'Hi Dana'),
  memory_consistency: chat('Who am I?', 'Dana'),
  code_review: code(),
  code_review_set: code(),
  model_judge: [[0, 8, 66, 18, WELL, 'in', 0, 'answer', INK], [76, 4, 40, 26, '#4a1d3b', 'pop', 0.5, 'LLM', '#fbcfe8'], yes()],
  service_check: [[0, 8, 66, 18, WELL, 'in', 0, 'answer', INK], [74, 15, 14, 4, MUTED, 'grow', 0.4], [92, 4, 26, 26, '#1e3a5f', 'pop', 0.6, '{ }', '#bfdbfe'], yes()],
  schema_extract_set: [[0, 2, 44, 6, GREY, 'in', 0], [0, 14, 44, 6, GREY, 'in', 0.2], [0, 26, 44, 6, GREY, 'in', 0.4], [58, 0, 90, 9, '#3b2a0a', 'move', 0.7], [58, 12, 90, 9, '#3b2a0a', 'move', 0.9], [58, 24, 90, 9, '#3b2a0a', 'move', 1.1]],
  schema_probe_set: [[0, 2, 36, 30, WELL, 'in', 0, '∅', INK], [50, 9, 60, 17, '#14532d', 'pop', 0.9, 'empty', '#bbf7d0'], yes()],
  memory_chat_set: chat('I am Dana', 'Hi Dana'),
  memory_consistency_check: chat('Who am I?', 'Dana'),
};

/** One sentence for each node type. */
const SAY: Record<string, string> = {
  dataset_loader: t('Gives the test rows.'),
  model_ref: t('Picks the model that answers.'),
  prompt_template: t('Tells the model what to do.'),
  generate: t('Asks the model every row and keeps the answers.'),
  retrieve: t('Finds the passages of a document for each row.'),
  match_scorer: t('Compares each answer with the expected one.'),
  schema_check: t('Checks that each answer is JSON with allowed values.'),
  determinism_check: t('Asks twice. The answer must not change.'),
  latency_profile: t('Measures how long the answers take.'),
  faithfulness: t('Checks that the passages support each answer.'),
  findings_scorer: t('Counts the real problems that were found.'),
  compare_paired: t('Compares the new version with the live one, row by row.'),
  gate: t('Turns the scores into PASS or FAIL.'),
  report: t('Writes the result as a page.'),
  rag_benchmark: t('Tries many document settings and finds the best.'),
  prompt_evaluate: t('Runs prompt versions and ranks them.'),
  prompt_run: t('Runs one prompt many times.'),
  schema_extract: t('Turns a text into fields.'),
  schema_probe: t('Sends empty texts. A good model invents nothing.'),
  memory_chat: t('Sends one message to a chat with memory.'),
  memory_consistency: t('Tells facts, then asks for them.'),
  code_review: t('Finds the problems in a piece of code.'),
  code_review_set: t('Finds the problems in each code snippet.'),
  model_judge: t('Another model reads each answer and says good or bad.'),
  service_check: t('Your own program says if each answer is good.'),
  schema_extract_set: t('Turns the text of each row into fields.'),
  schema_probe_set: t('Sends empty texts and counts the invented fields.'),
  memory_chat_set: t('Sends each row to a chat with memory.'),
  memory_consistency_check: t('Tells facts, asks for them, and counts the right answers.'),
};

export function nodeArt(type: string): Piece[] {
  return (ART[type] ?? []).map(([x, y, w, h, fill, motion, delay, text, ink]) => ({ x, y, w, h, fill, motion, delay: delay * 0.6, text, ink }));
}

export function nodeSay(type: string): string {
  return SAY[type] ?? '';
}
