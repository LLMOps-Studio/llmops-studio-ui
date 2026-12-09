import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '../layout/AppShell';
import type { Me } from '../api/types';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AgentDetailPage } from './AgentDetailPage';
import { AgentsPage } from './AgentsPage';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const ENGINEER: Me = { ...ME, permissions: { support: ['agent.read', 'agent.create', 'version.create'] } };
const AGENT = { team: 'support', slug: 'refund-bot', type: 'chat', description: '', owner: null, on_call: '', production: null, latest: null };

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/agents', element: <AgentsPage /> },
      { path: '/agents/:team/:agent', element: <AgentDetailPage /> },
    ],
  },
];

function stub(me: Me = ENGINEER): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/teams', 200, [{ slug: 'support', name: 'Support', members: {} }])
    .on('GET', '/api/v1/models', 200, { models: ['llama3.2:3b'], reachable: true });
}

describe('register an agent', () => {
  it('posts the agent and opens its page', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/teams/support/agents', 200, [])
      .on('POST', '/api/v1/teams/support/agents', 201, AGENT)
      .on('GET', '/api/v1/teams/support/agents/refund-bot', 200, AGENT)
      .on('GET', '/api/v1/teams/support/agents/refund-bot/versions', 200, []);
    fetch.install();
    renderRoutes(routes, '/agents');

    await userEvent.type(await screen.findByLabelText('Agent slug'), 'refund-bot');
    await userEvent.click(screen.getByRole('button', { name: /Register/ }));

    expect(await screen.findByText('Next step: create the first version below.')).toBeInTheDocument();
    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toMatchObject({ slug: 'refund-bot', type: 'chat' });
  });

  it('is hidden from a viewer', async () => {
    stub(ME).on('GET', '/api/v1/teams/support/agents', 200, []).install();
    renderRoutes(routes, '/agents');
    expect(await screen.findByText(/Ask a lead of your team/)).toBeInTheDocument();
    expect(screen.queryByText('Register an agent')).not.toBeInTheDocument();
  });
});

describe('new version', () => {
  it('needs a model and posts the prompt', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/teams/support/agents/refund-bot', 200, AGENT)
      .on('GET', '/api/v1/teams/support/agents/refund-bot/versions', 200, [])
      .on('POST', '/api/v1/teams/support/agents/refund-bot/versions', 201, { ref: 'support/refund-bot@v1', number: 1, created: true });
    fetch.install();
    renderRoutes(routes, '/agents/support/refund-bot');

    const create = await screen.findByRole('button', { name: /Create version/ });
    expect(create).toBeDisabled();
    await screen.findAllByRole('option', { name: 'llama3.2:3b' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'llama3.2:3b');
    await userEvent.type(screen.getByLabelText('System prompt'), 'Answer yes or no.');
    await userEvent.click(create);

    expect(await screen.findByText('support/refund-bot@v1 created.')).toBeInTheDocument();
    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toMatchObject({ model: 'llama3.2:3b', prompt: { name: 'refund-bot', system: 'Answer yes or no.', template: '{question}' }, prompt_ref: null, rag: null, judge: null });
  });
});
