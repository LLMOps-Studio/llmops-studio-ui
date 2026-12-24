import type { NodeDescription } from '../api/types';
import { t } from '../i18n';

export type StageKey = 'data' | 'answer' | 'check' | 'decide';

/** The four parts of a workflow, from left to right. */
export const STAGES: { key: StageKey; name: string; categories: string[] }[] = [
  { key: 'data', name: t('Data'), categories: ['source'] },
  { key: 'answer', name: t('Answer'), categories: ['generate', 'labs'] },
  { key: 'check', name: t('Check'), categories: ['check', 'stats'] },
  { key: 'decide', name: t('Decide'), categories: ['decide', 'output'] },
];

export function stageOf(spec: NodeDescription): StageKey {
  return STAGES.find((stage) => stage.categories.includes(spec.category))?.key ?? 'answer';
}
