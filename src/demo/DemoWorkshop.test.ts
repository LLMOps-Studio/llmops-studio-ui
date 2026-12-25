import type { Agent, GateRun, Run, TrialAnswer, Version } from '../api/types';
import { DemoLabs } from './DemoLabs';
import { DemoRefusal, demoSettings } from './DemoSettings';
import { demoWorkshop } from './DemoWorkshop';

const call = <T>(method: string, path: string, body: Record<string, unknown> = {}) => demoWorkshop.answer(method, `/api/v1${path}`, new URL('https://demo/?project=support'), body) as T;
const spec = (model: string) => ({ model, params: {}, prompt: { name: 'answer', version: '1', system: 'Day at most 14 and calls at most 500: yes. Else: no.', template: '{question}' } });
const LONG = 60_000;

describe('the workshop of the demo', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('takes a new agent from the first gate to live', () => {
    expect(call<Agent>('POST', '/agents', { slug: 'faq-bot', type: 'chat' }).latest).toBeNull();
    call('POST', '/agents/faq-bot/versions', spec('groq-gpt-oss-120b'));
    const gate = call<GateRun>('POST', '/agents/faq-bot/versions/1/gates');
    expect(gate.verdict).toBeNull();
    expect(call<DemoRefusal>('POST', '/agents/faq-bot/versions/1/stage', { stage: 'production' })).toBeInstanceOf(DemoRefusal);
    vi.advanceTimersByTime(LONG);
    expect(call<Run>('GET', `/runs/${gate.run_id}`).status).toBe('succeeded');
    expect(gate.verdict).toBe('PASS');
    call('POST', '/agents/faq-bot/versions/1/stage', { stage: 'candidate' });
    expect(call<Version>('POST', '/agents/faq-bot/versions/1/stage', { stage: 'production' }).stage).toBe('production');
  });

  it('gives a weak model a FAIL', () => {
    call('POST', '/agents/faq-bot/versions', spec('llama3.2:1b'));
    const gate = call<GateRun>('POST', '/agents/faq-bot/versions/2/gates');
    vi.advanceTimersByTime(LONG);
    call('GET', `/runs/${gate.run_id}`);
    expect(gate.verdict).toBe('FAIL');
  });

  it('stops a gate and continues with its answers', () => {
    const gate = call<GateRun>('POST', '/agents/faq-bot/versions/1/gates');
    vi.advanceTimersByTime(6000);
    call('POST', `/runs/${gate.run_id}/stop`);
    expect([gate.verdict, gate.can_continue]).toEqual(['STOPPED', true]);
    const kept = call<Run>('GET', `/runs/${gate.run_id}`).nodes.find((node) => node.node_type === 'generate')!.answered!;
    const next = call<GateRun>('POST', `/gates/${gate.id}/continue`);
    vi.advanceTimersByTime(2000);
    expect(call<Run>('GET', `/runs/${next.run_id}`).nodes.find((node) => node.node_type === 'generate')!.answered).toBeGreaterThanOrEqual(kept);
    vi.advanceTimersByTime(LONG);
    call('GET', `/runs/${next.run_id}`);
    expect(next.verdict).toBe('PASS');
  });

  it('pauses a gate: the same run goes on', () => {
    const gate = call<GateRun>('POST', '/agents/faq-bot/versions/1/gates');
    const path = `/runs/${gate.run_id}`;
    const answered = () => call<Run>('GET', path).nodes.find((node) => node.node_type === 'generate')!.answered!;
    vi.advanceTimersByTime(6000);
    call('POST', `${path}/pause`);
    const kept = answered();
    vi.advanceTimersByTime(LONG);
    expect([call<Run>('GET', path).status, answered(), gate.verdict]).toEqual(['paused', kept, null]);
    expect(call('POST', `${path}/pause`)).toBeInstanceOf(DemoRefusal);
    expect(call<{ run_id: string }>('POST', `${path}/resume`).run_id).toBe(gate.run_id);
    vi.advanceTimersByTime(LONG);
    expect(call<Run>('GET', path).status).toBe('succeeded');
    expect(gate.verdict).toBe('PASS');
  });

  it('continues a workflow of the Studio', () => {
    const { workflow } = call<Run>('GET', `/runs/${call<GateRun>('POST', '/agents/faq-bot/versions/1/gates').run_id}`);
    const { run_id } = call<{ run_id: string }>('POST', '/runs', { workflow });
    vi.advanceTimersByTime(6000);
    expect(call<Run>('POST', `/runs/${run_id}/stop`).can_continue).toBe(true);
    const next = call<{ run_id: string }>('POST', `/runs/${run_id}/continue`);
    vi.advanceTimersByTime(LONG);
    expect(call<Run>('GET', `/runs/${next.run_id}`).status).toBe('succeeded');
  });
});

describe('answers of the demo', () => {
  it('any question and any model get an answer', () => {
    const answer = demoSettings.answer('POST', '/api/v1/projects/support/try', new URL('https://demo/'), { question: 'I cancel on day 20 after 10 API calls. Refund?', model: 'groq-gpt-oss-120b' }) as TrialAnswer;
    expect(answer.output).toMatch(/^No\. Day 20/);
  });

  it('the review lab finds what is in the code', async () => {
    const review = (await new DemoLabs().answer('review', '/review', { code_snippet: 'import os\nos.system("ls " + name)\n' })) as { findings: { line: number; severity: string }[] };
    expect(review.findings[0]).toMatchObject({ line: 2, severity: 'high' });
  });

  it('the schema lab reads the fields of the text', async () => {
    const field = (name: string, type: string, enum_values: string[] | null = null) => ({ name, type, description: '', required: true, enum_values });
    const body = { raw_text: 'Hi, this is Dana Kim. Order ORD-88213 arrived broken.', schema_fields: [field('customer', 'string'), field('order_id', 'string'), field('priority', 'enum', ['low', 'high'])] };
    expect(await new DemoLabs().answer('schema', '/extract', body)).toMatchObject({ extracted_data: { customer: 'Dana Kim', order_id: 'ORD-88213', priority: 'high' } });
  });

  it('the memory lab recalls a fact of its chat', async () => {
    const lab = new DemoLabs();
    const say = (message: string) => lab.answer('memory', '/chat', { message, session_id: 's' });
    await say('My name is Elif.');
    expect(await say('What is my name?')).toMatchObject({ recalled_facts: ['name = Elif'] });
  });
});
