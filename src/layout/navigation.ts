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
  MoonStar,
  NotebookText,
  ScrollText,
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
      { label: t('Runs'), to: '/runs', icon: History, hint: t('The queue and earlier runs') },
      { label: t('Labs'), to: '/labs', icon: FlaskConical, hint: t('RAG, prompt, schema, memory and review') },
    ],
  },
  {
    label: t('Operate'),
    items: [
      { label: t('Projects'), to: '/projects', icon: Layers, hint: t('Your projects, roles and quotas') },
      { label: t('Observability'), to: '/observability', icon: LineChart, hint: t('Latency, tokens and errors') },
      { label: t('Checks'), to: '/checks', icon: MoonStar, hint: t('The nightly gate of the live versions') },
      { label: t('Lab status'), to: '/operate/labs', icon: FlaskConical, hint: t('Which labs run, and how to start one') },
      { label: t('People'), to: '/access', icon: KeyRound, hint: t('Users, passwords and API keys') },
      { label: t('Teams'), to: '/teams', icon: Users, hint: t('Members and roles') },
      { label: t('Audit log'), to: '/audit', icon: ScrollText, hint: t('Who changed what'), visible: (access) => access.canAdmin('audit.read') },
      { label: t('Providers'), to: '/providers', icon: Cloud, hint: t('Model providers and keys'), visible: (access) => access.canAdmin('platform.admin') },
    ],
  },
];

/** The labs of the Labs page; each is hidden when the deployment does not run it. */
export const LABS: (NavItem & { lab: string; nodes: string[]; what: string })[] = [
  { label: t('RAG'), to: '/labs/rag', icon: FileSearch, lab: 'rag', nodes: ['rag_benchmark'], what: t('Compare chunking, retrieval and the faithfulness of answers on a corpus.') },
  { label: t('Prompt'), to: '/labs/prompt', icon: MessageSquareText, lab: 'prompt', nodes: ['prompt_evaluate'], what: t('A/B test prompt versions on a dataset with an LLM judge.') },
  { label: t('Schema'), to: '/labs/schema', icon: ListChecks, lab: 'schema', nodes: ['schema_extract'], what: t('Check that answers fit a JSON schema; field accuracy for extraction agents.') },
  { label: t('Memory'), to: '/labs/memory', icon: BrainCircuit, lab: 'memory', nodes: ['memory_chat'], what: t('Test what an agent keeps between turns: recall and leaks.') },
  { label: t('Review'), to: '/labs/review', icon: ShieldCheck, lab: 'review', nodes: ['code_review'], what: t('Code review with team rules; security recall and finding precision.') },
];

export const HOME_PATH = '/fleet';
