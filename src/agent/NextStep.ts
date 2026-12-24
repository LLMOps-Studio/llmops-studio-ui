import type { GateRun, Stage, Version } from '../api/types';
import { t } from '../i18n';

export type NextAction = { kind: 'gate' } | { kind: 'version' } | { kind: 'move'; to: Stage } | { kind: 'open'; gate: number };

interface Situation {
  version: Version;
  production: Version | undefined;
  /** The newest gate run of the version, if any. */
  gate: GateRun | undefined;
  can: (permission: string) => boolean;
}

/** What to do now with a version: one action, or who the version waits for. */
export class NextStep {
  private constructor(
    readonly text: string,
    readonly label: string | null = null,
    readonly action: NextAction | null = null,
  ) {}

  static of({ version, production, gate, can }: Situation): NextStep {
    if (version.stage === 'production') return new NextStep(t('This version is live.'));
    if (gate && gate.verdict === null) return new NextStep(t('Gate #{0} runs.', gate.id), t('Follow the gate'), { kind: 'open', gate: gate.id });
    if (version.stage === 'retired') {
      if (!version.can_roll_back) return new NextStep(t('This version is retired.'));
      return can('version.promote')
        ? new NextStep(production ? t('It was live before v{0}.', production.number) : t('It was live before.'), t('Roll back to this version'), { kind: 'move', to: 'production' })
        : new NextStep(t('It was live before. A lead can roll back to it.'));
    }
    if (version.last_gate === 'PASS') return NextStep.passed(version, can);
    if (!version.last_gate) {
      return can('gate.run')
        ? new NextStep(t('No gate yet.'), t('Run gate'), { kind: 'gate' })
        : new NextStep(t('No gate yet. A reviewer or an engineer runs it.'));
    }
    const text =
      version.last_gate === 'FAIL'
        ? t('The gate failed. Read why, then make a new version.')
        : version.last_gate === 'NOT_ENOUGH_DATA'
          ? t('Too few rows to decide. Add rows to the dataset, then run the gate again.')
          : t('The gate ended with an error. Read why, then run it again.');
    return gate ? new NextStep(text, t('See why'), { kind: 'open', gate: gate.id }) : new NextStep(text, can('version.create') ? t('New version') : null, can('version.create') ? { kind: 'version' } : null);
  }

  private static passed(version: Version, can: Situation['can']): NextStep {
    if (version.stage === 'dev') {
      return can('version.stage_candidate')
        ? new NextStep(t('The gate passed.'), t('Make candidate'), { kind: 'move', to: 'candidate' })
        : new NextStep(t('The gate passed. It waits for an engineer.'));
    }
    return can('version.promote')
      ? new NextStep(t('The gate passed.'), t('Promote to production'), { kind: 'move', to: 'production' })
      : new NextStep(t('The gate passed. It waits for a lead.'));
  }
}
