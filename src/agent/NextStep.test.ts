import type { GateRun, Stage, Version } from '../api/types';
import { FAILED_GATE } from '../test/fixtures';
import { NextStep } from './NextStep';

const version = (stage: Stage, last_gate: string | null, can_roll_back = false) => ({ number: 2, stage, last_gate, can_roll_back }) as Version;
const gate = (verdict: string | null) => ({ ...FAILED_GATE, id: 9, verdict }) as GateRun;
const step = (item: Version, run: GateRun | undefined, ...permissions: string[]) => NextStep.of({ version: item, production: undefined, gate: run, can: (permission) => permissions.includes(permission) });

describe('NextStep', () => {
  it('starts with a gate', () => {
    expect(step(version('dev', null), undefined, 'gate.run').action).toEqual({ kind: 'gate' });
    expect(step(version('dev', null), undefined).action).toBeNull();
  });

  it('follows a gate that runs, whatever the last verdict was', () => {
    expect(step(version('dev', 'PASS'), gate(null), 'version.stage_candidate').action).toEqual({ kind: 'open', gate: 9 });
  });

  it('goes from PASS to candidate to production, by role', () => {
    expect(step(version('dev', 'PASS'), gate('PASS'), 'version.stage_candidate').action).toEqual({ kind: 'move', to: 'candidate' });
    expect(step(version('candidate', 'PASS'), gate('PASS'), 'version.promote').action).toEqual({ kind: 'move', to: 'production' });
    const engineer = step(version('candidate', 'PASS'), gate('PASS'), 'version.stage_candidate');
    expect(engineer.action).toBeNull();
    expect(engineer.text).toContain('waits for a lead');
  });

  it('never offers a move after a FAIL', () => {
    expect(step(version('candidate', 'FAIL'), gate('FAIL'), 'version.promote', 'version.stage_candidate').action).toEqual({ kind: 'open', gate: 9 });
  });

  it('offers a roll back only to a version that was live', () => {
    expect(step(version('retired', 'PASS', true), undefined, 'version.promote').action).toEqual({ kind: 'move', to: 'production' });
    expect(step(version('retired', 'PASS', false), undefined, 'version.promote').action).toBeNull();
    expect(step(version('production', 'PASS'), undefined, 'version.promote').action).toBeNull();
  });
});
