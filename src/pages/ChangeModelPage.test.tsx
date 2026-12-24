import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me, Version } from '../api/types';
import { AppShell } from '../layout/AppShell';
import { FAILED_GATE, ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { ChangeModelPage } from './ChangeModelPage';

const BASE = '/api/v1/agents/bot';
const AGENT = { project: 'support', team: 'support', slug: 'bot', type: 'chat', description: '', owner: null, on_call: '', production: 1, latest: 1 };
const LEAD: Me = { ...ME, permissions: { support: ['gate.run', 'version.create', 'version.stage_candidate', 'version.promote'] } };
const VERSION = (number: number, stage: Version['stage'], model: string, can_roll_back = false) => ({
  ref: `support/bot@v${number}`,
  number,
  stage,
  content_hash: 'a'.repeat(64),
  spec: { model, prompt: { name: 'p', version: '1', system: 'Be short.', template: '{question}' }, params: { temperature: 0 }, tools: [] },
  created_by: 'lead',
  created_at: '2026-12-09T10:00:00Z',
  last_gate: 'PASS',
  can_roll_back,
});
const routes = [{ element: <AppShell />, children: [{ path: '/agents/:project/:agent/model', element: <ChangeModelPage /> }] }];

function stub(versions: unknown[], egress = 'allowlist'): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, LEAD)
    .on('GET', '/api/v1/system/status', 200, { executor: 'inline', gateway: { reachable: true, egress_mode: egress, providers: [] }, runs: { waiting: 0, running: 0 }, labs: [] })
    .on('GET', '/api/v1/suites', 200, ['chat'])
    .on('GET', '/api/v1/models', 200, {
      reachable: true,
      models: ['llama3.2:3b', 'groq-fast', 'qwen2.5:7b'],
      details: [
        { name: 'llama3.2:3b', provider: 'ollama', local: true },
        { name: 'groq-fast', provider: 'groq', local: false },
        { name: 'qwen2.5:7b', provider: 'ollama', local: true },
      ],
    })
    .on('GET', BASE, 200, AGENT)
    .on('GET', `${BASE}/versions`, 200, versions);
}
const sent = (fetch: FetchStub, path: string) =>
  Promise.all(fetch.requests.filter((item) => item.method === 'POST' && new URL(item.url).pathname === path).map((item) => item.clone().json()));

describe('change the model', () => {
  it('copies the live version with the new model and runs its gate against production', async () => {
    const fetch = stub([VERSION(1, 'production', 'llama3.2:3b')])
      .on('POST', `${BASE}/versions`, 201, { ...VERSION(2, 'dev', 'groq-fast'), created: true })
      .on('POST', `${BASE}/versions/2/gates`, 202, { ...FAILED_GATE, verdict: null });
    fetch.install();
    renderRoutes(routes, '/agents/support/bot/model');

    const choice = await screen.findByRole('radiogroup', { name: 'New model' });
    const options = await within(choice).findAllByRole('radio');
    // The model of the live version is not offered; the local one comes first.
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([expect.stringContaining('qwen2.5:7b'), expect.stringContaining('groq-fast')]);
    await userEvent.click(options[1]);
    await userEvent.click(screen.getByRole('button', { name: /Copy and run the gate/ }));

    await vi.waitFor(async () => expect(await sent(fetch, `${BASE}/versions/2/gates`)).toEqual([{ suite: 'chat', force: false, baseline: 'production' }]));
    const [copy] = await sent(fetch, `${BASE}/versions`);
    expect(copy).toMatchObject({ model: 'groq-fast', prompt: { system: 'Be short.' }, params: { temperature: 0 } });
  });

  it('closes the models of providers when the gateway is local-only', async () => {
    stub([VERSION(1, 'production', 'llama3.2:3b')], 'local-only').install();
    renderRoutes(routes, '/agents/support/bot/model');
    expect(await screen.findByText('Closed: the gateway is local-only.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /groq-fast/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /qwen/ })).toBeEnabled();
  });

  it('makes a copy that passed live in one click', async () => {
    const fetch = stub([VERSION(2, 'dev', 'groq-fast'), VERSION(1, 'production', 'llama3.2:3b')])
      .on('GET', `${BASE}/versions/2/gates`, 200, [{ ...FAILED_GATE, verdict: 'PASS' }])
      .on('POST', `${BASE}/versions/2/stage`, 200, {});
    fetch.install();
    renderRoutes(routes, '/agents/support/bot/model?v=2&from=1');
    await userEvent.click(await screen.findByRole('button', { name: /Make v2 live/ }));
    await vi.waitFor(async () => expect((await sent(fetch, `${BASE}/versions/2/stage`)).map((body) => body.stage)).toEqual(['candidate', 'production']));
  });

  it('keeps a copy that failed away from production', async () => {
    stub([VERSION(2, 'dev', 'groq-fast'), VERSION(1, 'production', 'llama3.2:3b')]).on('GET', `${BASE}/versions/2/gates`, 200, [FAILED_GATE]).install();
    renderRoutes(routes, '/agents/support/bot/model?v=2&from=1');
    expect(await screen.findByText('The copy did not pass. Nothing changed for the users.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /live/ })).not.toBeInTheDocument();
  });

  it('goes back in one click', async () => {
    const fetch = stub([VERSION(2, 'production', 'groq-fast'), VERSION(1, 'retired', 'llama3.2:3b', true)])
      .on('GET', `${BASE}/versions/2/gates`, 200, [{ ...FAILED_GATE, verdict: 'PASS' }])
      .on('POST', `${BASE}/versions/1/stage`, 200, {});
    fetch.install();
    renderRoutes(routes, '/agents/support/bot/model?v=2&from=1');
    await userEvent.click(await screen.findByRole('button', { name: /Go back to v1/ }));
    await vi.waitFor(async () => expect(await sent(fetch, `${BASE}/versions/1/stage`)).toEqual([{ stage: 'production', reason: 'Model change undone: groq-fast -> llama3.2:3b' }]));
  });
});
