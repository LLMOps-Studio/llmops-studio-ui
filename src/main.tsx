import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { queryClient } from './app/queryClient';
import { router } from './app/router';
import { ToastProvider } from './components/ui';
import './index.css';
import { I18n } from './i18n';
import { Theme } from './theme/theme';

// Dark is the default theme; a stored choice is applied before the first render.
Theme.apply();
I18n.mark();

function start(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}

// The demo build (GitHub Pages) answers the API in the browser with sample data.
if (import.meta.env.VITE_DEMO === '1') {
  void import('./demo/DemoApi').then(({ DemoApi }) => {
    DemoApi.install();
    start();
  });
} else {
  start();
}
