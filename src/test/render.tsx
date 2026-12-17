import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ToastProvider } from '../components/ui';
import { ProjectContext } from '../projects/ProjectContext';
import { PROJECTS } from './fixtures';

/** Renders routes with a fresh query cache, as the app does. */
export function renderRoutes(routes: RouteObject[], path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  // A page without the app frame sees the project "support" selected.
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={queryClient}>
      <ProjectContext.Provider value={{ selected: 'support', select: () => undefined }}>
        <ToastProvider>{children}</ToastProvider>
      </ProjectContext.Provider>
    </QueryClientProvider>
  );
  return { router, ...render(wrap(<RouterProvider router={router} />)) };
}

/** A fetch stub that answers by "METHOD path" and records the requests. */
export class FetchStub {
  readonly requests: Request[] = [];
  private readonly routes = new Map<string, () => Response>();

  constructor() {
    // Every signed-in page asks for the projects (the project picker).
    this.on('GET', '/api/v1/projects', 200, PROJECTS);
  }

  on(method: string, path: string, status: number, body?: unknown): this {
    this.routes.set(`${method} ${path}`, () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    return this;
  }

  install(): void {
    vi.stubGlobal('fetch', async (input: Request) => {
      this.requests.push(input);
      const url = new URL(input.url);
      const route = this.routes.get(`${input.method} ${url.pathname}`);
      return route ? route() : new Response(null, { status: 404 });
    });
  }
}
