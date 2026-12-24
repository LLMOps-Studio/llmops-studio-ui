import type { Agent, FleetEntry, GateRun, Run, Version } from '../api/types';
import { NOT_RECORDED, Recording } from './Recording';
import { SCENARIOS } from './scenarios';

const AGENT = '/api/v1/agents/refund-bot';

describe('Recording', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const make = (gates?: number[]) => {
    const recording = new Recording();
    recording.reset(gates);
    return { recording, call: <T>(method: string, path: string, body = {}) => recording.answer(method, path, Recording.PROJECT, body) as T };
  };

  it('plays a gate: it runs first, then shows the recorded verdict', () => {
    const { recording, call } = make();
    expect(call<GateRun[]>('GET', '/api/v1/gates')).toEqual([]);
    const gate = call<GateRun>('POST', `${AGENT}/versions/1/gates`);
    expect(gate).toMatchObject({ verdict: null, summary: null });
    expect(call<Run>('GET', `/api/v1/runs/${gate.run_id}`).status).toBe('running');

    vi.advanceTimersByTime(recording.events(2).at(-1)!.at);
    const done = call<GateRun>('GET', `/api/v1/gates/${gate.id}`);
    expect(done.verdict).toBe('FAIL');
    expect(done.summary!.rates[0]).toMatchObject({ k: 29, n: 40 });
    expect(call<Run>('GET', `/api/v1/runs/${gate.run_id}`).nodes.every((node) => node.status === 'succeeded')).toBe(true);
  });

  it('moves a version to production and shows it in the fleet', () => {
    const { recording, call } = make();
    call('POST', `${AGENT}/versions/2/gates`);
    vi.advanceTimersByTime(recording.events(3).at(-1)!.at);
    call('POST', `${AGENT}/versions/2/stage`, { stage: 'candidate' });
    const live = call<Version>('POST', `${AGENT}/versions/2/stage`, { stage: 'production' });
    expect(live).toMatchObject({ stage: 'production', last_gate: 'PASS', decision: { override: false } });
    expect(call<FleetEntry[]>('GET', '/api/v1/fleet').find((entry) => entry.agent === 'refund-bot')).toMatchObject({ number: 2, stage: 'production' });
    expect(call<Agent>('GET', AGENT).production).toBe(2);
  });

  it('leaves other projects and other changes to the sample data', () => {
    const { recording, call } = make();
    expect(recording.answer('GET', '/api/v1/gates', 'support', {})).toBe(NOT_RECORDED);
    expect(call('POST', '/api/v1/agents')).toBe(NOT_RECORDED);
    expect(call('POST', `${AGENT}/versions`)).toBe(NOT_RECORDED);
  });

  it('says what the recorded answers say', () => {
    const story = SCENARIOS.find((item) => item.key === 'prompt')!;
    const shown = story.steps.filter((step) => step.answers).map((step) => step.answers!.map((answer) => answer.right));
    expect(shown).toEqual([[false, false, false], [true, true, true]]);
  });
});
