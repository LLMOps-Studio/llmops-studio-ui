import { FetchStub } from '../test/render';
import { StudioApi } from './client';
import { ApiError } from './errors';

describe('StudioApi', () => {
  beforeEach(() => {
    document.cookie = 'studio_csrf=token-123';
  });

  it('sends the CSRF cookie as a header on changes only', async () => {
    const stub = new FetchStub().on('GET', '/api/v1/teams', 200, []).on('POST', '/api/v1/auth/logout', 204);
    stub.install();
    const { client } = new StudioApi();

    await client.GET('/api/v1/teams');
    await client.POST('/api/v1/auth/logout');

    expect(stub.requests[0].headers.get('X-CSRF-Token')).toBeNull();
    expect(stub.requests[1].headers.get('X-CSRF-Token')).toBe('token-123');
  });

  it('turns the error body into an ApiError', async () => {
    new FetchStub().on('GET', '/api/v1/teams', 403, { error: { code: 'forbidden', message: 'Needs team.read' } }).install();
    const { client } = new StudioApi();

    const error = await client.GET('/api/v1/teams').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: 'forbidden', message: 'Needs team.read', isForbidden: true });
  });
});
