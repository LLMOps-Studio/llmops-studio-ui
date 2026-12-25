import { ModelName } from '../agent/ModelPlace';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Table, Td, TextAreaField, Th } from '../components/ui';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { LABS } from './labApi';
import { LabBar } from './LabBar';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { ReviewResult } from './types';
import { t } from '../i18n';

const lab = LABS.review;

export const REVIEW_LAB: LabInfo = {
  title: t('Review lab'),
  description: t('Runs security, style and performance checks on a code change, then one model call writes a summary and adds the issues the tools did not find.'),
  node: 'code_review',
  standalone: 'review',
  api: lab,
};

const SAMPLE = `import sqlite3

def get_user(name):
    conn = sqlite3.connect('app.db')
    q = f"SELECT * FROM users WHERE name = '{name}'"
    return conn.execute(q).fetchall()
`;

const SEVERITY = { high: 'bg-fail-bg text-fail', medium: 'bg-warn/10 text-warn', low: 'bg-raised text-ink-muted' } as const;

export function ReviewLab() {
  const [code, setCode] = useState(SAMPLE);
  const [model, setModel] = useState('');
  const review = useMutation({
    mutationFn: () => lab.post<ReviewResult>('/review', { code_snippet: code, model: model || null }),
  });

  const found = review.data?.findings;

  return (
    <LabShell info={REVIEW_LAB}>
      <LabBar
        busy={review.isPending}
        missing={code.trim() ? null : t('Paste some Python.')}
        result={
          found &&
          (found.length
            ? { text: t('{0} FINDINGS', found.length), tone: 'wait', line: t('{0} high', found.filter((finding) => finding.severity === 'high').length) }
            : { text: t('CLEAN'), tone: 'good', line: t('The tools and the model found nothing.') })
        }
        ready={t('{0} lines of Python', code.split('\n').length)}
      >
        <Button variant="primary" onClick={() => review.mutate()} busy={review.isPending} disabled={!code.trim()}>
          <Play aria-hidden className="size-4" /> {t('Run review')}
        </Button>
      </LabBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('Code')} note={t('language: python')} />
          <div className="flex flex-col gap-4 px-[18px] pb-4">
            <TextAreaField label={t('Source')} rows={14} value={code} onChange={(event) => setCode(event.target.value)} spellCheck={false} />
            <ModelSelect value={model} onChange={setModel} />
            <p className="text-xs text-ink-muted">{t('Also runs on GitHub pull requests through a signed webhook (HMAC).')}</p>
          </div>
        </Card>
        <div className="flex min-w-0 flex-col gap-3.5">
          {review.error && <ErrorState error={review.error} />}
          <Card>
            <CardHeader title={t('Steps')} />
            {!review.data ? (
              <EmptyState title={review.isPending ? t('The analyzers and the model are working. A 3B model takes about 15 s.') : t('No review yet.')} />
            ) : (
              <ul className="divide-y divide-line">
                {review.data.steps.map((step) => (
                  <li key={step.agent} className="flex items-center gap-3 px-4 py-3 text-sm">
                    {step.error ? <XCircle aria-label={t('failed')} className="size-4 text-fail" /> : <CheckCircle2 aria-label={t('done')} className="size-4 text-pass" />}
                    <span className="font-medium text-ink">{step.agent}</span>
                    <span className="ml-auto text-xs text-ink-muted">{step.error ?? t('{0} finding{1} · {2}', step.findings, step.findings === 1 ? '' : 's', formatSeconds(step.seconds))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {review.data && (
            <>
              <Card>
                <CardHeader title={t('Findings ({0})', review.data.findings.length)} />
                {review.data.findings.length === 0 ? (
                  <EmptyState title={t('The tools and the model found nothing.')} />
                ) : (
                  <Table>
                    <thead>
                      <tr>
                        <Th>{t('Severity')}</Th>
                        <Th>{t('Area')}</Th>
                        <Th>{t('Source')}</Th>
                        <Th>{t('Line')}</Th>
                        <Th>{t('Finding')}</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.data.findings.map((finding, index) => (
                        <tr key={index}>
                          <Td>
                            <span className={cn('rounded px-2 py-0.5 text-xs', SEVERITY[finding.severity])}>{finding.severity}</span>
                          </Td>
                          <Td>{finding.agent}</Td>
                          <Td>
                            <span className={cn('rounded px-2 py-0.5 text-xs', finding.source === 'llm' ? 'bg-run-bg text-run' : 'bg-raised text-ink-muted')}>
                              {finding.source === 'llm' ? t('model') : finding.source}
                            </span>
                          </Td>
                          <Td>{finding.line ?? '—'}</Td>
                          <Td>
                            {finding.message} <Mono className="text-xs text-ink-muted">{finding.rule}</Mono>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
                  {t('Source "model": an issue that the model found and the tools did not. Check these rows before you act on them.')}
                </p>
              </Card>
              <Card>
                <CardHeader title={t('Summary')} actions={<ModelName name={review.data.model} className="text-xs text-ink-muted" />} />
                <p className="whitespace-pre-wrap p-4 text-sm leading-relaxed text-ink-soft">{review.data.review}</p>
              </Card>
            </>
          )}
        </div>
      </div>
    </LabShell>
  );
}
