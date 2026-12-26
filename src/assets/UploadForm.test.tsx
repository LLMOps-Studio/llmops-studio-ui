import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { DatasetsPage } from '../pages/DatasetsPage';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { UploadForm } from './UploadForm';

const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write'] } };
const VERSION = { id: 9, number: 1, sha256: 'ab'.repeat(32), media_type: 'jsonl', size_bytes: 40, rows: 8, fields: ['question', 'label'], note: '', created_by: 'lead', created_at: '2026-12-26T10:00:00Z', used_by: [] };
const ASSET = { id: 5, project: 'support', kind: 'dataset', name: 'refunds', description: '', created_at: '2026-12-26T10:00:00Z', latest: VERSION, versions: 1, official: null };

function stub(): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, WRITER)
    .on('GET', '/api/v1/projects', 200, PROJECTS)
    .on('GET', '/api/v1/suites', 200, [])
    .on('POST', '/api/v1/assets', 201, { ...ASSET, history: [VERSION] });
}

describe('dataset upload', () => {
  const pick = async () => {
    const field = await screen.findByLabelText<HTMLInputElement>('File');
    await userEvent.upload(field, new File(['{}'], 'sorular.jsonl'));
    return field;
  };

  it('shows the chosen file, and is empty after the upload', async () => {
    stub().install();
    const created = vi.fn();
    renderRoutes([{ path: '/', element: <UploadForm kind="dataset" onCreated={created} /> }], '/');

    expect(await screen.findByText('Choose a file or drop it here')).toBeInTheDocument();
    const field = await pick();
    expect(screen.getByText('sorular.jsonl')).toBeInTheDocument();
    expect(screen.getByText('1 KB · ready to upload')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Name'), 'refunds');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    await vi.waitFor(() => expect(created).toHaveBeenCalled());
    expect(await screen.findByText('Choose a file or drop it here')).toBeInTheDocument();
    expect(field.files).toHaveLength(0);
  });

  it('the page says what was uploaded', async () => {
    stub().on('GET', '/api/v1/assets', 200, [ASSET]).on('GET', '/api/v1/assets/5', 200, { ...ASSET, history: [VERSION] }).install();
    renderRoutes([{ path: '/datasets', element: <DatasetsPage /> }], '/datasets?tab=dataset&project=support');

    await pick();
    await userEvent.type(screen.getByLabelText('Name'), 'refunds');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText('refunds is uploaded: 8 rows, version 1.')).toBeInTheDocument();
  });
});
