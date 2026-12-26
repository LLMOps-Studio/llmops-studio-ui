import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SavedList, SaveForm } from '../studio/SavedWorkflows';
import { keys } from '../api/queries';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { RunComparePage } from './RunComparePage';
import { RunsPage } from './RunsPage';

const RUN = (id: string, version: string | null, seconds = 30) => ({
  id,
  workflow_name: 'triage',
  status: 'succeeded',
  created_at: '2026-12-09T10:00:00Z',
  finished_at: new Date(Date.parse('2026-12-09T10:00:00Z') + seconds * 1000).toISOString(),
  workflow_id: version ? 3 : null,
  workflow_version: version,
});
const SAVED = {
  id: 3,
  project: 'personal',
  name: 'triage',
  description: '',
  created_at: '2026-12-09T09:00:00Z',
  latest: { id: 12, number: 2, content_hash: 'h', nodes: 3, note: 'more rows', created_by: 'admin', created_at: '2026-12-09T09:30:00Z' },
  versions: 2,
};
const routes = [
  { path: '/runs', element: <RunsPage /> },
  { path: '/runs/compare', element: <RunComparePage /> },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/workflows', 200, [SAVED]);
}

describe('runs', () => {
  it('lists runs with their saved version and compares two of them', async () => {
    stub()
      .on('GET', '/api/v1/runs', 200, [RUN('aaaaaaaa11', 'triage@v2'), RUN('bbbbbbbb22', 'triage@v1'), RUN('cccccccc33', null)])
      .install();
    renderRoutes(routes, '/runs');

    const row = (await screen.findByText('triage@v2')).closest('li')!;
    expect(within(row).getByText(/ · 30 s/)).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Open run aaaaaaaa in Studio' })).toHaveAttribute('href', '/studio?run=aaaaaaaa11');
    expect(screen.getByText('not saved')).toBeInTheDocument();
    const compare = screen.getByRole('button', { name: /Compare/ });
    expect(compare).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Choose run aaaaaaaa'));
    await userEvent.click(screen.getByLabelText('Choose run bbbbbbbb'));
    await userEvent.click(compare);

    expect(await screen.findByText('Compare runs')).toBeInTheDocument();
  });

  it('filters by saved workflow', async () => {
    const fetch = stub().on('GET', '/api/v1/runs', 200, []);
    fetch.install();
    renderRoutes(routes, '/runs?workflow=3');

    expect(await screen.findByText('No runs yet.')).toBeInTheDocument();
    const listed = fetch.requests.find((request) => new URL(request.url).pathname === '/api/v1/runs')!;
    expect(new URL(listed.url).searchParams.get('workflow_id')).toBe('3');
  });
});

describe('list of runs', () => {
  it('follows a run until it ends', async () => {
    const fetch = stub().on('GET', '/api/v1/runs', 200, [{ ...RUN('aaaaaaaa11', 'triage@v2'), status: 'running', finished_at: null }]);
    fetch.install();
    renderRoutes(routes, '/runs');

    expect(await screen.findByText('running now')).toBeInTheDocument();
    fetch.on('GET', '/api/v1/runs', 200, [RUN('aaaaaaaa11', 'triage@v2')]);
    expect(await screen.findByText('finished', undefined, { timeout: 5_000 })).toBeInTheDocument();
  });

  it('does not share the cache of Studio, which asks for one run', () => {
    expect(keys.runs(3, 0, 1)).not.toEqual(keys.runs(3, 0, 24));
  });
});

describe('run comparison', () => {
  it('shows the settings that differ and the results with their change', async () => {
    stub()
      .on('GET', '/api/v1/runs/compare', 200, {
        a: RUN('aaaaaaaa11', 'triage@v1', 60),
        b: RUN('bbbbbbbb22', 'triage@v2', 30),
        duration_s: [60, 30],
        settings: [{ node_id: 'gen', field: 'temperature', a: 0, b: 0.2 }],
        only_a: [],
        only_b: ['judge'],
        metrics: [
          {
            node_id: 'score',
            metric: 'rate · match',
            a: { value: 0.725, lower: 0.57, upper: 0.84, n: 40 },
            b: { value: 0.9, lower: 0.77, upper: 0.96, n: 40 },
          },
          { node_id: 'latency', metric: 'latency p95 s', a: { value: 1.3, n: 40 }, b: { value: 1.8, n: 40 } },
          { node_id: 'gate', metric: 'verdict', a: { text: 'FAIL' }, b: { text: 'PASS' } },
        ],
      })
      .install();
    renderRoutes(routes, '/runs/compare?a=aaaaaaaa11&b=bbbbbbbb22');

    const setting = (await screen.findByText('temperature')).closest('tr')!;
    expect(within(setting).getByText('0.2')).toBeInTheDocument();
    expect(screen.getByText('Only in B: judge.')).toBeInTheDocument();
    const rate = screen.getByText('rate · match').closest('tr')!;
    expect(within(rate).getByText('0.725 [0.570, 0.840] · n = 40')).toBeInTheDocument();
    expect(within(rate).getByText('+0.175')).toHaveClass('text-pass');
    // A longer p95 is worse.
    expect(within(screen.getByText('latency p95 s').closest('tr')!).getByText('+0.500')).toHaveClass('text-fail');
    expect(within(screen.getByText('verdict').closest('tr')!).getByText('changed')).toBeInTheDocument();
  });
});

describe('saved workflows in studio', () => {
  it('opens the latest version of a saved workflow', async () => {
    stub().install();
    const opened: [number, number][] = [];
    renderRoutes([{ path: '/', element: <SavedList onOpen={(id, number) => opened.push([id, number])} /> }], '/');

    await userEvent.click(await screen.findByRole('button', { name: /triage/ }));

    expect(opened).toEqual([[3, 2]]);
  });

  it('saves with a note', async () => {
    const notes: string[] = [];
    renderRoutes([{ path: '/', element: <SaveForm busy={false} onSave={(note) => notes.push(note)} onCancel={() => undefined} /> }], '/');

    await userEvent.type(screen.getByLabelText('Version note'), 'two more rows ');
    await userEvent.click(screen.getByRole('button', { name: /Save version/ }));

    expect(notes).toEqual(['two more rows']);
  });
});
