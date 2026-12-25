import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me, NoteRecord } from '../api/types';
import { EditDescription } from '../edit/details';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { NotesCard } from './NotesCard';

const LEAD: Me = { ...ME, permissions: { support: ['agent.read', 'note.write', 'asset.write'] } };
const NOTE: NoteRecord = {
  id: 7, project: 'support', target_kind: 'agent', target: 'bot', author: 'lead', body: 'Why 0.7?', created_at: '2026-12-24T10:00:00Z', edited_at: null,
  needs_answer: true, solved_by: null, solved_at: null, can_edit: true, can_delete: true,
};
const OTHER: NoteRecord = { ...NOTE, id: 8, author: 'eve', body: 'Looks fine.', needs_answer: false, can_edit: false, can_delete: false };

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, LEAD).on('GET', '/api/v1/notes', 200, [NOTE, OTHER]);
}

async function body(fetch: FetchStub, method: string): Promise<unknown> {
  const found = () => fetch.requests.find((request) => request.method === method);
  await waitFor(() => expect(found()).toBeDefined());
  return found()!.clone().json();
}

const card = [{ path: '/', element: <NotesCard project="support" team="support" kind="agent" target="bot" title="Comments" /> }];

describe('comments', () => {
  it('edits an own comment; the comment of another has no buttons', async () => {
    const fetch = stub().on('PATCH', '/api/v1/notes/7', 200, NOTE);
    fetch.install();
    renderRoutes(card, '/');

    const own = (await screen.findByText('Why 0.7?')).closest('li')!;
    expect(screen.getByText('1 need an answer')).toBeInTheDocument();
    expect(within(screen.getByText('Looks fine.').closest('li')!).queryByRole('button')).toBeNull();
    await userEvent.click(within(own).getByRole('button', { name: 'Edit' }));
    const box = within(own).getByLabelText('Change the comment');
    expect(within(own).getByRole('button', { name: 'Save' })).toBeDisabled();
    await userEvent.clear(box);
    await userEvent.type(box, 'Why 0.8?{Control>}{Enter}{/Control}');
    expect(await body(fetch, 'PATCH')).toEqual({ body: 'Why 0.8?', needs_answer: true });
  });

  it('writes one with Ctrl+Enter', async () => {
    const fetch = stub().on('POST', '/api/v1/notes', 201, OTHER);
    fetch.install();
    renderRoutes(card, '/');
    await userEvent.type(await screen.findByLabelText('New comment'), 'Agreed{Control>}{Enter}{/Control}');
    expect(await body(fetch, 'POST')).toMatchObject({ body: 'Agreed', needs_answer: false });
  });
});

it('changes a description', async () => {
  const fetch = stub().on('PUT', '/api/v1/descriptions', 200, {});
  fetch.install();
  renderRoutes([{ path: '/', element: <EditDescription kind="prompt" id={3} name="refund" description="Old" /> }], '/');
  await userEvent.click(await screen.findByRole('button', { name: 'Edit refund' }));
  await userEvent.clear(screen.getByLabelText('Description'));
  await userEvent.type(screen.getByLabelText('Description'), 'New');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await body(fetch, 'PUT')).toEqual({ kind: 'prompt', key: '3', description: 'New' });
});
