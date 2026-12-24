import { ArrowRight } from 'lucide-react';
import { Link, NavLink, useParams } from 'react-router';
import { Card, GLOSSARY, Mono, PageHeader, type TermKey } from '../components/ui';
import { OrderDemo } from '../gates/OrderDemo';
import { BandDemo, DoorDemo, NodesDemo } from '../help/Demos';
import { HELP, TOPICS, type HelpDemo } from '../help/pages';
import { useInstalledLabs } from '../labs/installed';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { RoleTable } from '../teams/TeamRules';
import { t } from '../i18n';

/** The documentation: folders at the side, one topic with its example. */
export function HelpPage() {
  const { topic: id } = useParams();
  const index = Math.max(0, TOPICS.findIndex((topic) => topic.id === id));
  const topic = TOPICS[index];
  const next = TOPICS[index + 1];
  return (
    <Page>
      <div className="grid gap-7 lg:grid-cols-[13rem_1fr]">
        <nav aria-label={t('Documentation')} className="flex h-fit flex-col gap-4 lg:sticky lg:top-20">
          {HELP.map((folder) => (
            <div key={folder.title} className="flex flex-col gap-0.5">
              <span className="px-2.5 pb-1 text-[11px] font-bold tracking-wider text-ink-muted uppercase">{folder.title}</span>
              {folder.topics.map((item) => (
                <NavLink
                  key={item.id}
                  to={`/help/${item.id}`}
                  aria-current={item === topic ? 'page' : undefined}
                  className={cn('rounded-lg px-2.5 py-1.5 text-sm transition-colors', item === topic ? 'bg-chip font-semibold text-chip-ink' : 'text-ink-soft hover:bg-raised')}
                >
                  {item.title}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <article key={topic.id} className="flex max-w-3xl min-w-0 flex-col gap-6">
          <PageHeader title={topic.title} />
          <p className="text-[15px] leading-relaxed text-ink">{topic.lead}</p>
          {topic.demo && <Example demo={topic.demo} />}
          {topic.sections.map(([title, text]) => (
            <section key={title} className="flex flex-col gap-1.5">
              <h2 className="text-[15px] font-semibold text-strong">{title}</h2>
              <p className="text-sm leading-relaxed text-ink-soft">{text}</p>
            </section>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
            {topic.open ? (
              <Link to={topic.open.to} className="text-link hover:underline">
                {topic.open.label}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link to={`/help/${next.id}`} className="flex items-center gap-1.5 text-link hover:underline">
                {t('Next: {0}', next.title)} <ArrowRight aria-hidden className="size-4" />
              </Link>
            )}
          </div>
        </article>
      </div>
    </Page>
  );
}

function Example({ demo }: { demo: HelpDemo }) {
  switch (demo) {
    case 'band':
      return <BandDemo />;
    case 'door':
      return <DoorDemo />;
    case 'order':
      return <OrderDemo />;
    case 'nodes':
      return <NodesDemo />;
    case 'words':
      return <Words />;
    case 'roles':
      return (
        <Card className="pt-2">
          <RoleTable />
        </Card>
      );
    case 'keys':
      return <Keys />;
    case 'labs':
      return <Labs />;
    case 'ci':
      return <Ci />;
  }
}

const TERMS: [TermKey, string][] = [
  ['wilson', 'Wilson interval'],
  ['lower', '95% lower bound'],
  ['n', 'n'],
  ['verdict', 'Verdict'],
  ['candidate', 'Candidate'],
  ['p95', 'p95'],
  ['determinism', 'Determinism'],
  ['noninferiority', 'Non-inferiority'],
  ['mcnemar', 'McNemar test'],
  ['holm', 'Holm correction'],
  ['faithfulness', 'Faithfulness'],
  ['judge', 'Judge'],
  ['digest', 'Digest'],
  ['hallucination', 'Hallucination rate'],
];

function Words() {
  return (
    <Card>
      <dl className="divide-y divide-line">
        {TERMS.map(([key, label]) => (
          <div key={key} className="px-5 py-3">
            <dt className="text-sm font-medium text-ink">{label}</dt>
            <dd className="text-xs leading-relaxed text-ink-muted">{GLOSSARY[key]}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const KEYS: [keys: string, what: string][] = [
  ['?', t('Open the help of the page')],
  ['Ctrl + Z', t('Undo in Studio')],
  ['Ctrl + Shift + Z', t('Redo in Studio')],
  ['Shift + drag', t('Select many nodes')],
  ['Ctrl + click', t('Add a node to the selection')],
  ['Delete', t('Delete the selected nodes or lines')],
];

function Keys() {
  return (
    <Card>
      <dl className="divide-y divide-line">
        {KEYS.map(([keys, what]) => (
          <div key={keys} className="flex items-center gap-4 px-5 py-2.5 text-sm">
            <dt className="w-40">
              <kbd className="rounded-md border border-line-strong bg-well px-2 py-0.5 font-mono text-xs text-strong">{keys}</kbd>
            </dt>
            <dd className="text-ink-soft">{what}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const LABS: { title: string; text: string; to: string; lab: string }[] = [
  { title: t('RAG lab'), text: t('Upload a document, try chunk sizes and models, and find the best quality for the latency.'), to: '/labs/rag', lab: 'rag' },
  { title: t('Prompt lab'), text: t('Edit a prompt, run it five times to see if it is stable, diff two versions, score them.'), to: '/labs/prompt', lab: 'prompt' },
  { title: t('Schema lab'), text: t('Build a JSON schema, extract fields from text, and check if the model invents data for empty input.'), to: '/labs/schema', lab: 'schema' },
  { title: t('Memory lab'), text: t('Chat over several turns and measure how often the agent recalls facts you told it.'), to: '/labs/memory', lab: 'memory' },
  { title: t('Review lab'), text: t('Paste code: tools find issues by line, agents write a summary for the pull request.'), to: '/labs/review', lab: 'review' },
];

function Labs() {
  const installed = useInstalledLabs();
  return (
    <Card>
      <ul className="divide-y divide-line">
        {LABS.filter((lab) => installed.isInstalled(lab.lab)).map((lab) => (
          <li key={lab.title} className="px-5 py-3">
            <Link to={lab.to} className="text-sm font-medium text-link hover:underline">
              {lab.title}
            </Link>
            <p className="text-xs text-ink-muted">{lab.text}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Ci() {
  return (
    <Card className="flex flex-col gap-3 p-5 text-sm text-ink-soft">
      <pre className="overflow-x-auto rounded-lg bg-well p-3 font-mono text-xs text-ink">evenbeam gate support/refund-bot --spec agent.yaml --suite chat</pre>
      <p>
        {t('The API has Swagger at')} <Mono>/docs</Mono>. {t('Press Authorize and paste the key.')}
      </p>
      <p>
        <Mono>make demo</Mono> {t('in evenbeam-platform adds sample data: the team support and the agent refund-bot with two versions.')}
      </p>
    </Card>
  );
}
