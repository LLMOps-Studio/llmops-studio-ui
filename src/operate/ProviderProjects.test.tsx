import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FetchStub, renderRoutes } from '../test/render';
import { ProviderProjectsRow } from './ProviderProjects';

const NAMES = [
  { slug: 'support', name: 'Support', team: 'support' },
  { slug: 'hr', name: 'HR', team: 'people' },
];

it('chooses the projects of a provider from a list', async () => {
  const fetch = new FetchStub().on('GET', '/api/v1/admin/provider-projects', 200, NAMES).on('PUT', '/api/v1/admin/provider-access/groq', 200, []);
  fetch.install();
  const row = (
    <table>
      <tbody>
        <ProviderProjectsRow provider="groq" projects={null} />
      </tbody>
    </table>
  );
  renderRoutes([{ path: '/', element: row }], '/');

  await userEvent.click(screen.getByRole('button', { name: 'Choose the projects of groq' }));
  await userEvent.click(await screen.findByRole('radio', { name: 'Only the projects that I choose' }));
  expect(screen.getByText('Nothing chosen: no project can use groq.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('checkbox', { name: /HR/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  const put = () => fetch.requests.find((request) => request.method === 'PUT');
  await waitFor(() => expect(put()).toBeDefined());
  expect(await put()!.clone().json()).toEqual({ projects: ['hr'], reason: '' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
