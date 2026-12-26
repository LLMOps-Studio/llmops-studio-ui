/**
 * The project that the pages show. The URL (`?project=`) has priority, so a
 * shared link opens the same project; the last selection of the user is
 * kept in localStorage for links without it.
 *
 * `ALL` ("*") shows the lists of every project the user sees; a write then
 * needs a project of its own (the forms ask for it).
 */
export class ProjectSelection {
  static readonly ALL = '*';
  static readonly PARAM = 'project';
  private static readonly STORAGE_PREFIX = 'evenbeam.project.';
  /** Paths whose lists and writes take `?project=`. */
  private static readonly SCOPED = [
    '/api/v1/agents',
    '/api/v1/assets',
    '/api/v1/prompts',
    '/api/v1/workflows',
    '/api/v1/runs',
    '/api/v1/gates',
    '/api/v1/fleet',
    '/api/v1/revalidation/preview',
    '/api/v1/imports',
    '/api/v1/notes',
    // The model pickers list only the providers that the project may use.
    '/api/v1/models',
    // Lab calls go through the studio, which checks the project role.
    '/api/v1/labs',
  ];

  /** Set by the app frame on each render, before the page asks for data. */
  current: string | null = null;

  get concrete(): string | null {
    return this.current === ProjectSelection.ALL ? null : this.current;
  }

  stored(username: string): string | null {
    return window.localStorage.getItem(ProjectSelection.STORAGE_PREFIX + username);
  }

  store(username: string, project: string): void {
    window.localStorage.setItem(ProjectSelection.STORAGE_PREFIX + username, project);
  }

  /** The request with the selected project, unless it names one itself. */
  async scope(request: Request): Promise<Request> {
    const project = this.concrete;
    if (project === null) return request;
    const url = new URL(request.url);
    const scoped = ProjectSelection.SCOPED.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`));
    if (!scoped || url.searchParams.has(ProjectSelection.PARAM)) return request;
    url.searchParams.set(ProjectSelection.PARAM, project);
    // A new URL needs a new request: copy the method, headers and body
    // (a Request as the init of another one loses its streamed body).
    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.clone().arrayBuffer();
    return new Request(url, {
      method: request.method,
      headers: request.headers,
      body,
      credentials: request.credentials,
      signal: request.signal,
    });
  }
}

export const projectSelection = new ProjectSelection();
