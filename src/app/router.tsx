import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '../layout/AppShell';
import { HOME_PATH } from '../layout/navigation';
import { BrokenPage } from '../pages/BrokenPage';
import { LoginPage } from '../pages/LoginPage';

/**
 * Pages load on first visit, so the canvas and the chart libraries of the
 * labs are not part of the first download.
 */
export const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    { path: '/join/:token', lazy: async () => ({ Component: (await import('../pages/JoinPage')).JoinPage }) },
    { path: '/password/:token', lazy: async () => ({ Component: (await import('../pages/PasswordPage')).PasswordPage }) },
    {
      element: <AppShell />,
      children: [
        {
          errorElement: <BrokenPage />,
          children: [
            { index: true, element: <Navigate to={HOME_PATH} replace /> },
            { path: 'projects', lazy: async () => ({ Component: (await import('../pages/ProjectsPage')).ProjectsPage }) },
            { path: 'fleet', lazy: async () => ({ Component: (await import('../pages/FleetPage')).FleetPage }) },
            { path: 'agents/:project/:agent', lazy: async () => ({ Component: (await import('../pages/AgentDetailPage')).AgentDetailPage }) },
            { path: 'agents/:project/:agent/model', lazy: async () => ({ Component: (await import('../pages/ChangeModelPage')).ChangeModelPage }) },
            { path: 'agents/:project/:agent/judge', lazy: async () => ({ Component: (await import('../pages/JudgePage')).JudgePage }) },
            { path: 'profile', lazy: async () => ({ Component: (await import('../pages/ProfilePage')).ProfilePage }) },
            { path: 'inbox', lazy: async () => ({ Component: (await import('../pages/InboxPage')).InboxPage }) },
            { path: 'gates', lazy: async () => ({ Component: (await import('../pages/GateRunsPage')).GateRunsPage }) },
            { path: 'checks', lazy: async () => ({ Component: (await import('../pages/ChecksPage')).ChecksPage }) },
            { path: 'gates/:id', lazy: async () => ({ Component: (await import('../pages/GateRunPage')).GateRunPage }) },
            { path: 'suites', lazy: async () => ({ Component: (await import('../pages/SuitesPage')).SuitesPage }) },
            { path: 'suites/:project/:name', lazy: async () => ({ Component: (await import('../pages/OwnSuitePage')).OwnSuitePage }) },
            { path: 'datasets', lazy: async () => ({ Component: (await import('../pages/DatasetsPage')).DatasetsPage }) },
            { path: 'prompts', lazy: async () => ({ Component: (await import('../pages/PromptsPage')).PromptsPage }) },
            { path: 'observability', lazy: async () => ({ Component: (await import('../pages/ObservabilityPage')).ObservabilityPage }) },
            { path: 'help', lazy: async () => ({ Component: (await import('../pages/HelpPage')).HelpPage }) },
            { path: 'help/:topic', lazy: async () => ({ Component: (await import('../pages/HelpPage')).HelpPage }) },
            { path: 'agents', lazy: async () => ({ Component: (await import('../pages/AgentsPage')).AgentsPage }) },
            { path: 'runs', lazy: async () => ({ Component: (await import('../pages/RunsPage')).RunsPage }) },
            { path: 'runs/:runId/version', lazy: async () => ({ Component: (await import('../pages/VersionFromRunPage')).VersionFromRunPage }) },
            { path: 'gates/compare', lazy: async () => ({ Component: (await import('../pages/GateComparePage')).GateComparePage }) },
            { path: 'runs/compare', lazy: async () => ({ Component: (await import('../pages/RunComparePage')).RunComparePage }) },
            { path: 'studio', lazy: async () => ({ Component: (await import('../pages/StudioPage')).StudioPage }) },
            { path: 'try', lazy: async () => ({ Component: (await import('../pages/TryModelsPage')).TryModelsPage }) },
            { path: 'settings', lazy: async () => ({ Component: (await import('../pages/SettingsPage')).SettingsPage }) },
            { path: 'labs', lazy: async () => ({ Component: (await import('../pages/LabsPage')).LabsPage }) },
            { path: 'operate/labs', lazy: async () => ({ Component: (await import('../pages/LabStatusPage')).LabStatusPage }) },
            { path: 'labs/:lab', lazy: async () => ({ Component: (await import('../pages/LabPage')).LabPage }) },
            { path: 'access', lazy: async () => ({ Component: (await import('../pages/AccessPage')).AccessPage }) },
            { path: 'teams', lazy: async () => ({ Component: (await import('../pages/TeamsPage')).TeamsPage }) },
            { path: 'audit', lazy: async () => ({ Component: (await import('../pages/AuditPage')).AuditPage }) },
            { path: 'providers', lazy: async () => ({ Component: (await import('../pages/ProvidersPage')).ProvidersPage }) },
            { path: '*', lazy: async () => ({ Component: (await import('../pages/NotFoundPage')).NotFoundPage }) },
          ],
        },
      ],
    },
  ],
  // The demo on GitHub Pages is served under /<repository>/.
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);
