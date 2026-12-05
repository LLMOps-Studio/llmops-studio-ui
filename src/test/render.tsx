import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ToastProvider } from '../components/ui';

/** Renders routes with a fresh query cache, as the app does. */
export function renderRoutes(routes: RouteObject[], path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  return { router, ...render(wrap(<RouterProvider router={router} />)) };
}

/** A fetch stub that answers by "METHOD path" and records the requests. */
export class FetchStub {
  readonly requests: Request[] = [];
  private readonly routes = new Map<string, () => Response>();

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
