import type { GateRun, Run } from '../api/types';
import { t } from '../i18n';
import { STEP_NAMES, type GateStep, type StepState } from './GateSteps';

const ROWS = ['dataset_loader'];
const ANSWERS = ['model_ref', 'prompt_template', 'retrieve', 'generate', 'code_review_set'];
const VERDICT = ['gate', 'report'];

/** The four steps of a gate run, from the states of its workflow nodes. */
export class GateProgress {
  static steps(gate: GateRun, run: Run, live: Record<string, string>): GateStep[] {
    const groups: string[][] = [[], [], [], []];
    for (const node of run.nodes) {
      const status = live[node.node_id] ?? node.status;
      groups[GateProgress.stepOf(node.node_type)].push(status);
    }
    const checks = gate.summary?.checks.length;
    const what = [
      gate.resolved?.dataset_sha256 ? t('The rows of the dataset, pinned.') : t('The rows of the suite {0}.', gate.suite),
      gate.baseline ? t('This version and {0} answer each row.', gate.baseline) : t('This version answers each row.'),
      checks ? t('{0} checks read the same answers.', checks) : t('The checks read the same answers.'),
      gate.verdict === null ? t('All checks pass = PASS.') : t(gate.verdict.replaceAll('_', ' ')),
    ];
    return STEP_NAMES.map((name, index) => ({ name, what: what[index], state: GateProgress.stateOf(groups[index], gate) }));
  }

  private static stepOf(type: string): number {
    if (ROWS.includes(type)) return 0;
    if (ANSWERS.includes(type)) return 1;
    return VERDICT.includes(type) ? 3 : 2;
  }

  private static stateOf(statuses: string[], gate: GateRun): StepState {
    if (statuses.includes('failed')) return 'failed';
    if (statuses.length > 0 && statuses.every((status) => status === 'succeeded')) return 'done';
    if (gate.verdict === 'STOPPED') return 'stopped';
    if (gate.verdict !== null) return 'waits';
    return statuses.some((status) => status === 'running' || status === 'succeeded') ? 'runs' : 'waits';
  }
}
