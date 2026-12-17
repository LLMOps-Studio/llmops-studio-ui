import createClient, { type Middleware } from 'openapi-fetch';
import { projectSelection } from '../projects/selection';
import { ApiError, type ApiErrorBody } from './errors';
import type { paths } from './schema';

/**
 * Typed client of the studio API. Types come from `api/openapi.json`
 * (`npm run gen:api`), so an API change breaks the build, not the page.
 *
 * Requests go to the same origin: the Vite dev server and nginx proxy
 * `/api` to studio-core. The session cookie then needs no CORS setup, and
 * the CSRF cookie is readable by this page.
 */
export class StudioApi {
  static readonly CSRF_COOKIE = 'studio_csrf';
  static readonly CSRF_HEADER = 'X-CSRF-Token';
  private static readonly SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

  readonly client = createClient<paths>({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    // Resolved per call, not at creation: tests replace the global fetch.
    fetch: (request) => globalThis.fetch(request),
  });

  constructor() {
    this.client.use(this.project, this.csrf, this.errors);
  }

  /** Lists and writes of the selected project (see ProjectSelection). */
  private readonly project: Middleware = {
    onRequest: ({ request }) => projectSelection.scope(request),
  };

  /** Double-submit CSRF: echo the cookie in a header on every change. */
  private readonly csrf: Middleware = {
    onRequest: ({ request }) => {
      if (StudioApi.SAFE_METHODS.has(request.method)) return request;
      const token = StudioApi.readCookie(StudioApi.CSRF_COOKIE);
      if (token) request.headers.set(StudioApi.CSRF_HEADER, token);
      return request;
    },
  };

  /** Turn every non-2xx response into an ApiError, so queries can throw. */
  private readonly errors: Middleware = {
    onResponse: async ({ response }) => {
      if (response.ok) return response;
      const body = (await response
        .clone()
        .json()
        .catch(() => undefined)) as ApiErrorBody | undefined;
      throw new ApiError(response.status, body);
    },
  };

  static readCookie(name: string): string | undefined {
    const prefix = `${name}=`;
    const entry = document.cookie.split('; ').find((part) => part.startsWith(prefix));
    return entry ? decodeURIComponent(entry.slice(prefix.length)) : undefined;
  }
}

export const studioApi = new StudioApi();
export const api = studioApi.client;
