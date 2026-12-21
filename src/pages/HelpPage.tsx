import { Link } from 'react-router';
import { Card, CardHeader, GLOSSARY, Mono, PageHeader, type TermKey } from '../components/ui';
import { useInstalledLabs } from '../labs/installed';
import { Page } from '../layout/AppShell';
import { t } from '../i18n';

const FLOW: { title: string; text: string; to: string }[] = [
  { title: t('Team'), text: t('An admin creates a team and adds members as viewer, engineer or lead.'), to: '/teams' },
  { title: t('Agent'), text: t('A lead registers an agent. Its type (chat, extraction, rag) picks the gate suite.'), to: '/agents' },
  { title: t('Version'), text: t('A version is a model plus a prompt, pushed from the UI, the API or the evenbeam CLI. It never changes.'), to: '/agents' },
  { title: t('Gate'), text: t('The gate runs the version on the suite dataset and checks each rate by its 95% lower bound.'), to: '/gates' },
  { title: t('Promotion'), text: t('A lead promotes a version with a PASS gate. A FAIL or NOT_ENOUGH_DATA gate blocks it.'), to: '/fleet' },
];

const LABS: { title: string; text: string; to: string; lab: string }[] = [
  { title: t('RAG lab'), text: t('Upload a document, try chunk sizes and models, and find the best quality for the latency.'), to: '/labs/rag', lab: 'rag' },
  { title: t('Prompt lab'), text: t('Edit a prompt, run it five times to see if it is stable, diff two versions, score them.'), to: '/labs/prompt', lab: 'prompt' },
  { title: t('Schema lab'), text: t('Build a JSON schema, extract fields from text, and check if the model invents data for empty input.'), to: '/labs/schema', lab: 'schema' },
  { title: t('Memory lab'), text: t('Chat over several turns and measure how often the agent recalls facts you told it.'), to: '/labs/memory', lab: 'memory' },
  { title: t('Review lab'), text: t('Paste code: tools find issues by line, agents write a summary for the pull request.'), to: '/labs/review', lab: 'review' },
];

const TERMS: [TermKey, string][] = [
  ['wilson', 'Wilson interval'],
  ['lower', '95% lower bound'],
  ['n', 'n'],
  ['verdict', 'Verdict'],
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

export function HelpPage() {
  const installed = useInstalledLabs();
  return (
    <Page>
      <PageHeader title={t('How to use')} description={t('Evenbeam decides if an agent version is ready for production, with numbers you can check.')} />
      <div className="space-y-6">
        <Card>
          <CardHeader title={t('The release flow')} />
          <ol className="grid gap-px bg-line md:grid-cols-5">
            {FLOW.map((step, index) => (
              <li key={step.title} className="bg-surface p-4">
                <Link to={step.to} className="text-sm font-medium text-link hover:underline">
                  {index + 1}. {step.title}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title={t('Labs: try one part')} />
            <ul className="divide-y divide-line">
              {LABS.filter((lab) => installed.isInstalled(lab.lab)).map((lab) => (
                <li key={lab.title} className="px-4 py-3">
                  <Link to={lab.to} className="text-sm font-medium text-link hover:underline">
                    {lab.title}
                  </Link>
                  <p className="text-xs text-ink-muted">{lab.text}</p>
                </li>
              ))}
            </ul>
            <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
              {t('Each lab is also a node in the')} <Link to="/studio" className="text-link hover:underline">{t('Workflow Studio')}</Link>.
            </p>
          </Card>
          <Card>
            <CardHeader title={t('Terms')} />
            <dl className="divide-y divide-line">
              {TERMS.map(([key, label]) => (
                <div key={key} className="px-4 py-3">
                  <dt className="text-sm font-medium text-ink">{label}</dt>
                  <dd className="text-xs text-ink-muted">{GLOSSARY[key]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <Card>
          <CardHeader title={t('Sample data and CI')} />
          <div className="space-y-2 p-4 text-sm text-ink-soft">
            <p>
              <Mono>make demo</Mono> {t('in evenbeam-platform adds the team')} <Mono>support</Mono>{t(', a lead (')}<Mono>lena</Mono>{t('), a viewer (')}<Mono>vic</Mono>{t(') and')}{' '}
              <Mono>refund-bot</Mono> {t('with two versions: v1 has a weak prompt, v2 states the policy in steps. Run the gate on both and compare.')}
            </p>
            <p>
              {t('In CI:')} <Mono>evenbeam gate support/refund-bot --spec agent.yaml --suite chat</Mono>{t('. Exit code 0 is PASS; 1 is FAIL or NOT_ENOUGH_DATA.')}
            </p>
            <p>
              {t('The API has Swagger at')} <Mono>/docs</Mono>{t(': press Authorize and paste an API key from the')}{' '}
              <Link to="/access" className="text-link hover:underline">{t('Access')}</Link> page.
            </p>
          </div>
        </Card>
      </div>
    </Page>
  );
}
