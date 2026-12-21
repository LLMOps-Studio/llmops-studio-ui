import { useState } from 'react';
import { usePromptDiff } from '../api/queries';
import type { PromptDetail } from '../api/types';
import { Card, CardHeader, EmptyState, ErrorState, SelectField, Spinner } from '../components/ui';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** Line diff of the system text and the template of two versions. */
export function PromptDiffCard({ prompt }: { prompt: PromptDetail }) {
  const numbers = prompt.history.map((version) => version.number).sort((a, b) => a - b);
  const [base, setBase] = useState(numbers.at(-2) ?? numbers[0]);
  const [head, setHead] = useState(numbers.at(-1) ?? numbers[0]);
  const diff = usePromptDiff(prompt.id, base, head);
  if (numbers.length < 2) return null;

  return (
    <Card>
      <CardHeader
        title={t('Diff v{0} → v{1}', base, head)}
        actions={
          <div className="flex gap-2">
            <VersionSelect label={t('Base')} numbers={numbers} value={base} onChange={setBase} />
            <VersionSelect label={t('Head')} numbers={numbers} value={head} onChange={setHead} />
          </div>
        }
      />
      {base === head ? (
        <EmptyState title={t('Choose two different versions.')} />
      ) : diff.error ? (
        <div className="p-4">
          <ErrorState error={diff.error} />
        </div>
      ) : !diff.data ? (
        <Spinner />
      ) : (
        <div className="space-y-3 p-4">
          {diff.data.system.length > 0 && <DiffBlock title={t('System')} lines={diff.data.system} />}
          <DiffBlock title={t('Template')} lines={diff.data.template} />
        </div>
      )}
    </Card>
  );
}

function DiffBlock({ title, lines }: { title: string; lines: PromptDiffLines }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-muted">{title}</p>
      <pre className="overflow-x-auto rounded-lg border border-line font-mono text-xs leading-relaxed">
        {lines.map((line, index) => (
          <div key={index} className={cn('px-3', line.op === '+' && 'bg-pass-bg text-pass', line.op === '-' && 'bg-fail-bg text-fail')}>
            {line.op} {line.text}
          </div>
        ))}
      </pre>
    </div>
  );
}

type PromptDiffLines = { op: ' ' | '-' | '+'; text: string }[];

function VersionSelect({ label, numbers, value, onChange }: { label: string; numbers: number[]; value: number; onChange: (number: number) => void }) {
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-8">
      {numbers.map((number) => (
        <option key={number} value={number}>
          v{number}
        </option>
      ))}
    </SelectField>
  );
}
