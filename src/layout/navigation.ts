import {
  Activity,
  Boxes,
  BrainCircuit,
  FileSearch,
  FlaskConical,
  Gauge,
  GitPullRequestArrow,
  KeyRound,
  ListChecks,
  ListTodo,
  MessageSquareText,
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
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  {
    label: 'Release',
    items: [
      { label: 'Fleet', to: '/fleet', icon: Gauge },
      { label: 'Agents', to: '/agents', icon: Boxes },
      { label: 'Gate runs', to: '/gates', icon: GitPullRequestArrow },
      { label: 'Suites', to: '/suites', icon: ListTodo },
    ],
  },
  {
    label: 'Build',
    items: [{ label: 'Workflow Studio', to: '/studio', icon: Workflow }],
  },
  {
    label: 'Labs',
    items: [
      { label: 'RAG', to: '/labs/rag', icon: FileSearch },
      { label: 'Prompt', to: '/labs/prompt', icon: MessageSquareText },
      { label: 'Schema', to: '/labs/schema', icon: ListChecks },
      { label: 'Memory', to: '/labs/memory', icon: BrainCircuit },
      { label: 'Review', to: '/labs/review', icon: ShieldCheck },
      { label: 'Batch eval', to: '/labs/batch', icon: FlaskConical },
    ],
  },
  {
    label: 'Operate',
    items: [
      { label: 'Access', to: '/access', icon: KeyRound },
      { label: 'Teams', to: '/teams', icon: Users },
      { label: 'Audit log', to: '/audit', icon: ScrollText, visible: (access) => access.canAdmin('audit.read') },
    ],
  },
];

export const HOME_PATH = '/fleet';
export const BRAND_ICON = Activity;
