import {
  Boxes,
  BrainCircuit,
  Cloud,
  Database,
  FileSearch,
  Gauge,
  GitPullRequestArrow,
  History,
  KeyRound,
  Layers,
  LineChart,
  ListChecks,
  ListTodo,
  MessageSquareText,
  NotebookText,
  ScrollText,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { Access } from '../auth/access';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** One line under the label in the menu. */
  hint?: string;
  /** Hide the item from users who cannot use the page. */
  visible?: (access: Access) => boolean;
  /** The lab of the page: hidden when the deployment does not run it. */
  lab?: string;
}

/** A group of the top bar. A group with one item is a plain link. */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  { label: 'Fleet', items: [{ label: 'Fleet', to: '/fleet', icon: Gauge }] },
  { label: 'Agents', items: [{ label: 'Agents', to: '/agents', icon: Boxes }] },
  {
    label: 'Gates',
    items: [
      { label: 'Gate runs', to: '/gates', icon: GitPullRequestArrow, hint: 'Results, nightly checks, CI' },
      { label: 'Suites', to: '/suites', icon: ListTodo, hint: 'The checks of each agent type' },
    ],
  },
  {
    label: 'Data',
    items: [
      { label: 'Datasets', to: '/datasets', icon: Database, hint: 'Golden sets and corpora with versions' },
      { label: 'Prompts', to: '/prompts', icon: NotebookText, hint: 'Templates and the versions that use them' },
    ],
  },
  {
    label: 'Build',
    items: [
      { label: 'Workflow Studio', to: '/studio', icon: Workflow, hint: 'Connect labs and checks as nodes' },
      { label: 'Runs', to: '/runs', icon: History, hint: 'The queue and earlier runs' },
    ],
  },
  {
    label: 'Labs',
    items: [
      { label: 'RAG', to: '/labs/rag', icon: FileSearch, lab: 'rag', hint: 'Chunking, retrieval, faithfulness' },
      { label: 'Prompt', to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt', hint: 'A/B test prompt versions' },
      { label: 'Schema', to: '/labs/schema', icon: ListChecks, lab: 'schema', hint: 'Answers that fit a JSON schema' },
      { label: 'Memory', to: '/labs/memory', icon: BrainCircuit, lab: 'memory', hint: 'Recall between turns' },
      { label: 'Review', to: '/labs/review', icon: ShieldCheck, lab: 'review', hint: 'Code review with team rules' },
    ],
  },
  {
    label: 'Operate',
    items: [
      { label: 'Projects', to: '/projects', icon: Layers, hint: 'Your projects, roles and quotas' },
      { label: 'Observability', to: '/observability', icon: LineChart, hint: 'Latency, tokens and errors' },
      { label: 'Access', to: '/access', icon: KeyRound, hint: 'API keys for CI and scripts' },
      { label: 'Teams', to: '/teams', icon: Users, hint: 'Members and roles' },
      { label: 'Audit log', to: '/audit', icon: ScrollText, visible: (access) => access.canAdmin('audit.read') },
      { label: 'Providers', to: '/providers', icon: Cloud, visible: (access) => access.canAdmin('platform.admin') },
    ],
  },
];

export const HOME_PATH = '/fleet';
