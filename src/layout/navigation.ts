import {
  Activity,
  Boxes,
  BookOpen,
  Database,
  BrainCircuit,
  Cloud,
  FileSearch,
  Gauge,
  GitPullRequestArrow,
  History,
  KeyRound,
  Layers,
  ListChecks,
  ListTodo,
  MoonStar,
  LineChart,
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
  /** Hide the item from users who cannot use the page. */
  visible?: (access: Access) => boolean;
  /** The lab of the page: hidden when the deployment does not run it. */
  lab?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  {
    label: 'Release',
    items: [
      { label: 'Projects', to: '/projects', icon: Layers },
      { label: 'Fleet', to: '/fleet', icon: Gauge },
      { label: 'Agents', to: '/agents', icon: Boxes },
      { label: 'Gate runs', to: '/gates', icon: GitPullRequestArrow },
      { label: 'Nightly checks', to: '/nightly', icon: MoonStar },
      { label: 'Suites', to: '/suites', icon: ListTodo },
      { label: 'Datasets', to: '/datasets', icon: Database },
      { label: 'Prompts', to: '/prompts', icon: NotebookText },
    ],
  },
  {
    label: 'Build',
    items: [
      { label: 'Workflow Studio', to: '/studio', icon: Workflow },
      { label: 'Runs', to: '/runs', icon: History },
    ],
  },
  {
    label: 'Labs',
    items: [
      { label: 'RAG', to: '/labs/rag', icon: FileSearch, lab: 'rag' },
      { label: 'Prompt', to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt' },
      { label: 'Schema', to: '/labs/schema', icon: ListChecks, lab: 'schema' },
      { label: 'Memory', to: '/labs/memory', icon: BrainCircuit, lab: 'memory' },
      { label: 'Review', to: '/labs/review', icon: ShieldCheck, lab: 'review' },
    ],
  },
  {
    label: 'Operate',
    items: [
      { label: 'Observability', to: '/observability', icon: LineChart },
      { label: 'Access', to: '/access', icon: KeyRound },
      { label: 'Teams', to: '/teams', icon: Users },
      { label: 'Audit log', to: '/audit', icon: ScrollText, visible: (access) => access.canAdmin('audit.read') },
      { label: 'Providers', to: '/providers', icon: Cloud, visible: (access) => access.canAdmin('platform.admin') },
    ],
  },
  {
    label: 'Help',
    items: [{ label: 'How to use', to: '/help', icon: BookOpen }],
  },
];

export const HOME_PATH = '/fleet';
export const BRAND_ICON = Activity;
