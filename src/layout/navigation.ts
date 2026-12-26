import {
  Boxes,
  BrainCircuit,
  Database,
  FileSearch,
  FlaskConical,
  Gauge,
  GitPullRequestArrow,
  History,
  Layers,
  LineChart,
  ListChecks,
  ListTodo,
  MessageSquareText,
  MessagesSquare,
  NotebookText,
  Settings2,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { Access } from '../auth/access';
import { t } from '../i18n';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** One line under the label in the menu. */
  hint?: string;
  /** Hide the item from users who cannot use the page. */
  visible?: (access: Access) => boolean;
  /** Other pages of the same area: the tabs of the page show them. */
  within?: string[];
  /** The lab of the page: hidden when the deployment does not run it. */
  lab?: string;
}

/** A group of the top bar. A group with one item is a plain link. */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  { label: t('Fleet'), items: [{ label: t('Fleet'), to: '/fleet', icon: Gauge }] },
  { label: t('Agents'), items: [{ label: t('Agents'), to: '/agents', icon: Boxes }] },
  { label: t('Gates'), items: [{ label: t('Gates'), to: '/gates', icon: GitPullRequestArrow }] },
  {
    label: t('Data'),
    items: [
      { label: t('Datasets'), to: '/datasets', icon: Database, hint: t('Golden sets and corpora with versions') },
      { label: t('Suites'), to: '/suites', icon: ListTodo, hint: t('The checks of each agent type') },
      { label: t('Prompts'), to: '/prompts', icon: NotebookText, hint: t('Templates and the versions that use them') },
    ],
  },
  {
    label: t('Build'),
    items: [
      { label: t('Workflow Studio'), to: '/studio', icon: Workflow, hint: t('Connect labs and checks as nodes') },
      { label: t('Try models'), to: '/try', icon: MessagesSquare, hint: t('One question to up to four models') },
      { label: t('Runs'), to: '/runs', icon: History, hint: t('The queue and earlier runs') },
      { label: t('Labs'), to: '/labs', icon: FlaskConical, hint: t('RAG, prompt, schema, memory and review') },
    ],
  },
  {
    label: t('Operate'),
    items: [
      { label: t('Projects'), to: '/projects', icon: Layers, hint: t('Your projects, roles and quotas') },
      { label: t('Teams'), to: '/teams', icon: Users, hint: t('Members and roles') },
      { label: t('Observability'), to: '/observability', icon: LineChart, hint: t('Latency, tokens and errors') },
      {
        label: t('System'),
        to: '/checks',
        icon: Settings2,
        hint: t('Nightly checks, labs, model providers, people and settings'),
        within: ['/operate/labs', '/providers', '/access', '/settings', '/audit'],
      },
    ],
  },
];

/** The labs of the Labs page; each is hidden when the deployment does not run it. */
export const LABS: (NavItem & { lab: string; nodes: string[]; what: string })[] = [
  { label: t('RAG'), to: '/labs/rag', icon: FileSearch, lab: 'rag', nodes: ['rag_benchmark'], what: t('Compare chunking, retrieval and the faithfulness of answers on a corpus.') },
  { label: t('Prompt'), to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt', nodes: ['prompt_evaluate'], what: t('A/B test prompt versions on a dataset with an LLM judge.') },
  { label: t('Schema'), to: '/labs/schema', icon: ListChecks, lab: 'schema', nodes: ['schema_extract', 'schema_extract_set', 'schema_probe_set'], what: t('Check that answers fit a JSON schema; field accuracy for extraction agents.') },
  { label: t('Memory'), to: '/labs/memory', icon: BrainCircuit, lab: 'memory', nodes: ['memory_chat', 'memory_chat_set', 'memory_consistency_check'], what: t('Test what an agent keeps between turns: recall and leaks.') },
  { label: t('Review'), to: '/labs/review', icon: ShieldCheck, lab: 'review', nodes: ['code_review'], what: t('Code review with team rules; security recall and finding precision.') },
];

/** True when the path is the page of the item or a page of its area. */
export const isInside = (item: NavItem, path: string): boolean => [item.to, ...(item.within ?? [])].some((page) => path.startsWith(page));

export const HOME_PATH = '/fleet';
