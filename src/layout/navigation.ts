import {
  Boxes,
  BrainCircuit,
  Cloud,
  Database,
  FileSearch,
  FlaskConical,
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
  { label: 'Gates', items: [{ label: 'Gates', to: '/gates', icon: GitPullRequestArrow }] },
  {
    label: 'Data',
    items: [
      { label: 'Datasets', to: '/datasets', icon: Database, hint: 'Golden sets and corpora with versions' },
      { label: 'Suites', to: '/suites', icon: ListTodo, hint: 'The checks of each agent type' },
      { label: 'Prompts', to: '/prompts', icon: NotebookText, hint: 'Templates and the versions that use them' },
    ],
  },
  {
    label: 'Build',
    items: [
      { label: 'Workflow Studio', to: '/studio', icon: Workflow, hint: 'Connect labs and checks as nodes' },
      { label: 'Runs', to: '/runs', icon: History, hint: 'The queue and earlier runs' },
      { label: 'Labs', to: '/labs', icon: FlaskConical, hint: 'RAG, prompt, schema, memory and review' },
    ],
  },
  {
    label: 'Operate',
    items: [
      { label: 'Projects', to: '/projects', icon: Layers, hint: 'Your projects, roles and quotas' },
      { label: 'Observability', to: '/observability', icon: LineChart, hint: 'Latency, tokens and errors' },
      { label: 'Access', to: '/access', icon: KeyRound, hint: 'API keys for CI and scripts' },
      { label: 'Teams', to: '/teams', icon: Users, hint: 'Members and roles' },
      { label: 'Audit log', to: '/audit', icon: ScrollText, hint: 'Who changed what', visible: (access) => access.canAdmin('audit.read') },
      { label: 'Providers', to: '/providers', icon: Cloud, hint: 'Model providers and keys', visible: (access) => access.canAdmin('platform.admin') },
    ],
  },
];

/** The labs of the Labs page; each is hidden when the deployment does not run it. */
export const LABS: (NavItem & { lab: string; nodes: string[]; what: string })[] = [
  { label: 'RAG', to: '/labs/rag', icon: FileSearch, lab: 'rag', nodes: ['rag_benchmark'], what: 'Compare chunking, retrieval and the faithfulness of answers on a corpus.' },
  { label: 'Prompt', to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt', nodes: ['prompt_evaluate'], what: 'A/B test prompt versions on a dataset with an LLM judge.' },
  { label: 'Schema', to: '/labs/schema', icon: ListChecks, lab: 'schema', nodes: ['schema_extract'], what: 'Check that answers fit a JSON schema; field accuracy for extraction agents.' },
  { label: 'Memory', to: '/labs/memory', icon: BrainCircuit, lab: 'memory', nodes: ['memory_chat'], what: 'Test what an agent keeps between turns: recall and leaks.' },
  { label: 'Review', to: '/labs/review', icon: ShieldCheck, lab: 'review', nodes: ['code_review'], what: 'Code review with team rules; security recall and finding precision.' },
];

export const HOME_PATH = '/fleet';
