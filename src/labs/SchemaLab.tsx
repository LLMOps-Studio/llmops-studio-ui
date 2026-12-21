import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Plus, ShieldQuestion, Sparkles, Trash2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, CardHeader, ErrorState, Mono, Table, Td, Term, TextAreaField, Th } from '../components/ui';
import { Kpi } from '../components/release';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { rateWithInterval } from './format';
import { LABS } from './labApi';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import { SchemaChecker } from './schemaCheck';
import type { Extraction, FieldType, ProbeReport, SchemaField } from './types';
import { t } from '../i18n';

const lab = LABS.schema;

export const SCHEMA_LAB: LabInfo = {
  title: t('Schema lab'),
  description: t('Extracts structured data against a schema you build, enums included. The empty-input probe shows whether the model refuses or invents data.'),
  node: 'schema_extract',
  standalone: 'schema',
  api: lab,
};

const TYPES: FieldType[] = ['string', 'enum', 'integer', 'number', 'boolean', 'array'];

interface FieldRow extends SchemaField {
  id: number;
  allowed: string;
}

const START: FieldRow[] = [
  { id: 1, name: 'customer', type: 'string', description: t('Full name of the customer'), required: true, allowed: '' },
  { id: 2, name: 'priority', type: 'enum', description: t('How urgent the ticket is'), required: true, allowed: 'low, medium, high' },
  { id: 3, name: 'order_id', type: 'string', description: t('Order number, e.g. ORD-12345'), required: true, allowed: '' },
];

const TICKET = 'Hi, this is Dana Kim. Order ORD-88213 arrived broken and I need a replacement this week.';

export function SchemaLab() {
  const [fields, setFields] = useState<FieldRow[]>(START);
  const [text, setText] = useState(TICKET);
  const [model, setModel] = useState('');

  const schema: SchemaField[] = fields.map(({ name, type, description, required, allowed }) => ({
    name: name.trim(),
    type,
    description,
    required,
    enum_values: type === 'enum' ? allowed.split(',').map((value) => value.trim()).filter(Boolean) : null,
  }));
  const names = schema.map((field) => field.name);
  const invalid =
    names.some((name) => !/^[A-Za-z_]\w*$/.test(name)) ||
    new Set(names).size !== names.length ||
    schema.some((field) => field.type === 'enum' && !field.enum_values?.length);

  const extract = useMutation({
    mutationFn: () => lab.post<Extraction>('/extract', { raw_text: text, schema_fields: schema, model: model || null }),
  });
  const probe = useMutation({
    mutationFn: () => lab.post<ProbeReport>('/probe/empty-input', { schema_fields: schema, model: model || null }),
  });

  const update = (id: number, patch: Partial<FieldRow>) => setFields((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const check = extract.data ? new SchemaChecker(schema).check(extract.data.extracted_data) : null;

  return (
    <LabShell info={SCHEMA_LAB}>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={t('Output schema')} />
          <Table>
            <thead>
              <tr>
                <Th>{t('Field')}</Th>
                <Th>{t('Type')}</Th>
                <Th>{t('Allowed values')}</Th>
                <Th>
                  <span className="sr-only">{t('Remove')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {fields.map((row) => (
                <tr key={row.id}>
                  <Td>
                    <input aria-label={t('Field name')} value={row.name} onChange={(event) => update(row.id, { name: event.target.value })} className="w-full rounded border border-line bg-canvas px-2 py-1 font-mono text-xs" />
                  </Td>
                  <Td>
                    <select aria-label={t('Field type')} value={row.type} onChange={(event) => update(row.id, { type: event.target.value as FieldType })} className="rounded border border-line bg-canvas px-2 py-1 text-xs">
                      {TYPES.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </Td>
                  <Td>
                    <input
                      aria-label={t('Allowed values')}
                      disabled={row.type !== 'enum'}
                      placeholder={row.type === 'enum' ? 'a, b, c' : '—'}
                      value={row.type === 'enum' ? row.allowed : ''}
                      onChange={(event) => update(row.id, { allowed: event.target.value })}
                      className="w-full rounded border border-line bg-canvas px-2 py-1 font-mono text-xs disabled:opacity-40"
                    />
                  </Td>
                  <Td>
                    <Button variant="ghost" size="sm" aria-label={t('Remove {0}', row.name || 'field')} disabled={fields.length === 1} onClick={() => setFields((rows) => rows.filter((item) => item.id !== row.id))}>
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="flex items-center justify-between gap-4 p-4">
            <Button
              size="sm"
              onClick={() => setFields((rows) => [...rows, { id: Math.max(...rows.map((row) => row.id)) + 1, name: '', type: 'string', description: '', required: true, allowed: '' }])}
            >
              <Plus aria-hidden className="size-4" /> {t('Add field')}
            </Button>
            {invalid && <p className="text-xs text-fail">{t('Names must be unique identifiers; an enum needs allowed values.')}</p>}
          </div>
        </Card>
        <Card>
          <CardHeader title={t('Input')} />
          <div className="space-y-4 p-4">
            <TextAreaField label={t('Input text')} rows={5} value={text} onChange={(event) => setText(event.target.value)} />
            <ModelSelect value={model} onChange={setModel} />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => extract.mutate()} busy={extract.isPending} disabled={invalid || !text.trim()}>
                <Sparkles aria-hidden className="size-4" /> {t('Extract')}
              </Button>
              <Button onClick={() => probe.mutate()} busy={probe.isPending} disabled={invalid}>
                <ShieldQuestion aria-hidden className="size-4" /> {t('Empty-input probe')}
              </Button>
            </div>
            {extract.error && <ErrorState error={extract.error} />}
          </div>
        </Card>
      </div>

      {extract.data && check && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi label={t('JSON valid')} value={<Verdict ok />} hint={t('The lab parsed and validated the answer.')} />
            <Kpi
              label={t('Schema valid')}
              value={<Verdict ok={check.wrong.length === 0} />}
              hint={check.wrong.length ? t('Wrong or missing: {0}', check.wrong.join(', ')) : t('{0} / {1} fields', check.present, check.total)}
            />
            <Kpi label={t('Latency')} value={formatSeconds(extract.data.latency_s)} hint={t('single call · {0}', extract.data.model)} />
          </div>
          <Card>
            <CardHeader title={t('Extracted output')} />
            <pre className="overflow-x-auto p-4 font-mono text-xs text-ink">{JSON.stringify(extract.data.extracted_data, null, 2)}</pre>
          </Card>
        </>
      )}

      {probe.error && <ErrorState error={probe.error} />}
      {probe.data && <ProbeCard report={probe.data} />}
    </LabShell>
  );
}

function Verdict({ ok }: { ok: boolean }) {
  return ok ? <CheckCircle2 aria-label={t('yes')} className="size-6 text-pass" /> : <XCircle aria-label={t('no')} className="size-6 text-fail" />;
}

function ProbeCard({ report }: { report: ProbeReport }) {
  return (
    <Card>
      <CardHeader
        title={t('Empty-input probe')}
        actions={
          <span className="text-xs text-ink-muted">
            <Term name="n">n</Term> = {report.n} · <Mono>{report.model}</Mono>
          </span>
        }
      />
      <p className="px-4 pt-3 text-sm text-ink-soft">
        {t('Refusal rate')}{' '}
        <strong className={cn(report.ci_lower >= 0.9 ? 'text-pass' : 'text-fail')}>{rateWithInterval(report.refusal_rate, report.ci_lower, report.ci_upper)}</strong>{' '}
        (<Term name="wilson">{t('Wilson 95%')}</Term>{t('). Inputs with no data must give empty fields; an invented value is a failure.')}
      </p>
      <Table>
        <thead>
          <tr>
            <Th>{t('Input')}</Th>
            <Th>{t('Outcome')}</Th>
            <Th>{t('Output')}</Th>
          </tr>
        </thead>
        <tbody>
          {report.samples.map((sample, index) => (
            <tr key={index}>
              <Td>
                <Mono>{JSON.stringify(sample.input)}</Mono>
              </Td>
              <Td className={sample.outcome === 'refused' ? 'text-pass' : 'text-fail'}>{sample.outcome === 'refused' ? t('refused') : t('invents data')}</Td>
              <Td>
                <Mono className="text-xs">{sample.error ?? JSON.stringify(sample.output)}</Mono>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
