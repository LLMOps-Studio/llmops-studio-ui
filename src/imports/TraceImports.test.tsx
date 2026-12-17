import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { DatasetsPage } from '../pages/DatasetsPage';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write'] } };
const RECORD = {
  id: 7,
  project: 'support',
  format: 'langfuse',
  filename: 'traces.json',
  sha256: 'e5'.repeat(32),
  records: 2,
  skipped: 1,
  mapping: null,
  created_by: 'lead',
  created_at: '2026-12-15T10:00:00Z',
  counts: { pending: 0, accepted: 0, rejected: 0 },
};
const DETAIL = {
  ...RECORD,
  paths: ['last_user', 'output', 'metadata.expected'],
  samples: [
    { trace_id: 'lf-1', messages: [{ role: 'user', content: 'Refund on day 3?' }], output: 'yes', metadata: { expected: 'refund' }, source: {} },
    { trace_id: 'lf-2', messages: [{ role: 'user', content: 'Where is my order?' }], output: 'on the way', metadata: {}, source: {} },
  ],
  skipped_records: [{ position: 3, reason: 'the record has no id' }],
};
const MAPPED = { ...DETAIL, mapping: { fields: { text: 'last_user', label: 'metadata.expected' } }, counts: { pending: 2, accepted: 0, rejected: 0 } };
const CANDIDATES = [
  { id: 1, import_id: 7, trace_id: 'lf-1', fields: { text: 'Refund on day 3?', label: 'refund' }, missing: [], status: 'pending', dataset_version_id: null, reviewed_by: null, reviewed_at: null },
  { id: 2, import_id: 7, trace_id: 'lf-2', fields: { text: 'Where is my order?', label: '' }, missing: ['label'], status: 'pending', dataset_version_id: null, reviewed_by: null, reviewed_at: null },
];
const SUITE = { name: 'tickets', suite_hash: 'h', suite: { dataset: { path: 'tickets.jsonl', fields: ['text'], expected_field: 'label' } } };

function stub(): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, WRITER)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/suites', 200, ['tickets'])
    .on('GET', '/api/v1/suites/tickets', 200, SUITE)
    .on('GET', '/api/v1/assets', 200, []);
}

describe('trace import', () => {
  it('uploads a file, maps the fields with a preview and makes candidates', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/imports', 200, [RECORD])
      .on('GET', '/api/v1/imports/7', 200, DETAIL)
      .on('POST', '/api/v1/imports', 201, DETAIL)
      .on('PUT', '/api/v1/imports/7/mapping', 200, { ...MAPPED, created: 2, duplicates: 0 });
    fetch.install();
    renderRoutes([{ path: '/datasets', element: <DatasetsPage /> }], '/datasets?tab=imports');

    const file = new File(['[]'], 'traces.json', { type: 'application/json' });
    await userEvent.upload(await screen.findByLabelText(/Trace file/), file);
    await userEvent.click(screen.getByRole('button', { name: /Upload/ }));
    expect(await screen.findByText(/2 records read, 1 skipped/)).toBeInTheDocument();
    expect(screen.getByText('Record 3: the record has no id')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/Fields of/), 'suite:tickets');
    const selects = await screen.findAllByLabelText(/From the trace/);
    expect(selects).toHaveLength(2);
    await userEvent.selectOptions(selects[0], 'last_user');
    await userEvent.selectOptions(selects[1], 'metadata.expected');
    expect(screen.getByText('Refund on day 3?')).toBeInTheDocument();
    expect(screen.getByText('empty')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Make candidates' }));

    expect(await screen.findByText('2 candidates.')).toBeInTheDocument();
    const put = fetch.requests.find((request) => request.method === 'PUT')!;
    expect(await put.clone().json()).toEqual({ fields: { text: 'last_user', label: 'metadata.expected' } });
    const upload = fetch.requests.find((request) => request.method === 'POST')!;
    expect(new URL(upload.url).pathname).toBe('/api/v1/imports');
  });

  it('fills an empty field, rejects nothing and adds the rows to a new dataset', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/imports', 200, [{ ...RECORD, mapping: MAPPED.mapping, counts: MAPPED.counts }])
      .on('GET', '/api/v1/imports/7', 200, MAPPED)
      .on('GET', '/api/v1/imports/7/candidates', 200, CANDIDATES)
      .on('PATCH', '/api/v1/candidates/2', 200, { ...CANDIDATES[1], fields: { text: 'Where is my order?', label: 'shipping' }, missing: [] })
      .on('POST', '/api/v1/imports/7/accept', 201, { asset_id: 5, number: 1, accepted: 1 });
    fetch.install();
    renderRoutes([{ path: '/datasets', element: <DatasetsPage /> }], '/datasets?tab=imports&import=7');

    expect(await screen.findByText('fill label to accept')).toBeInTheDocument();
    expect(screen.getByLabelText('Select lf-2')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Edit lf-2' }));
    const label = screen.getByLabelText('label of lf-2');
    await userEvent.type(label, 'shipping');
    await userEvent.click(screen.getByRole('button', { name: 'Save lf-2' }));
    const patch = fetch.requests.find((request) => request.method === 'PATCH')!;
    expect(await patch.clone().json()).toEqual({ fields: { text: 'Where is my order?', label: 'shipping' } });

    await userEvent.click(screen.getByLabelText('Select lf-1'));
    const form = screen.getByRole('button', { name: 'Add 1 to dataset' }).closest('form')!;
    await userEvent.selectOptions(within(form).getByLabelText('Check fields of'), 'tickets');
    await userEvent.click(within(form).getByRole('button', { name: 'Add 1 to dataset' }));

    expect(await screen.findByText('1 rows added: version 1 of the dataset.')).toBeInTheDocument();
    const accept = fetch.requests.find((request) => request.url.includes('/accept'))!;
    expect(await accept.clone().json()).toMatchObject({ candidate_ids: [1], new_dataset_name: 'from-traces', suite: 'tickets', dataset_id: null });
  });
});
