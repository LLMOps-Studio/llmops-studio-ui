import { useId, useState } from 'react';
import { cn } from '../lib/utils';
import type { JsonSchema } from './model';
import { SchemaDefaults } from './SchemaDefaults';
import { t } from '../i18n';

/** Fields with long text get a text area. */
const LONG_TEXT = /template|text|snippet|message|system|query/i;

interface SchemaFormProps {
  schema: Record<string, unknown>;
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
}

/**
 * A form for a node config, built from its JSON Schema: text, numbers,
 * booleans, enums, lists (one item per line) and JSON for other shapes.
 * The server checks the config again before the run starts.
 */
export function SchemaForm({ schema, value, onChange }: SchemaFormProps) {
  const root = schema as JsonSchema;
  const fields = Object.entries(root.properties ?? {});
  if (fields.length === 0) return <p className="text-xs text-ink-muted">{t('This node has no settings.')}</p>;

  const set = (name: string, next: unknown) => {
    const copy = { ...value };
    if (next === undefined) delete copy[name];
    else copy[name] = next;
    onChange(copy);
  };
  return (
    <div className="space-y-3">
      {fields.map(([name, field]) => (
        <SchemaField
          key={name}
          name={name}
          field={field}
          root={root}
          required={root.required?.includes(name) ?? false}
          value={value[name]}
          onChange={(next) => set(name, next)}
        />
      ))}
    </div>
  );
}

interface SchemaFieldProps {
  name: string;
  field: JsonSchema;
  root: JsonSchema;
  required: boolean;
  value: unknown;
  onChange: (value: unknown) => void;
}

const INPUT = 'w-full rounded-md border border-line-strong bg-canvas px-2 py-1.5 text-sm text-ink focus:border-primary-400 focus:outline-none';

function SchemaField({ name, field, root, required, value, onChange }: SchemaFieldProps) {
  const id = useId();
  const { schema, nullable } = SchemaDefaults.unwrap(field, root);
  const label = schema.title ?? name;
  const missing = required && (value === undefined || value === '' || (Array.isArray(value) && value.length === 0));
  const optional = nullable || !required;

  let control: React.ReactNode;
  if (schema.enum) {
    control = (
      <select id={id} className={INPUT} value={value === undefined ? '' : String(value)} onChange={(event) => onChange(event.target.value || undefined)}>
        {optional && <option value="">{t('(default)')}</option>}
        {schema.enum.map((option) => (
          <option key={String(option)} value={String(option)}>
            {String(option)}
          </option>
        ))}
      </select>
    );
  } else if (schema.type === 'boolean') {
    control = (
      <input id={id} type="checkbox" className="size-4 accent-primary-500" checked={Boolean(value ?? schema.default)} onChange={(event) => onChange(event.target.checked)} />
    );
  } else if (schema.type === 'integer' || schema.type === 'number') {
    control = (
      <input
        id={id}
        type="number"
        className={INPUT}
        step={schema.type === 'integer' ? 1 : 'any'}
        min={schema.minimum ?? schema.exclusiveMinimum}
        max={schema.maximum}
        value={value === undefined || value === null ? '' : String(value)}
        onChange={(event) => onChange(event.target.value === '' ? undefined : Number(event.target.value))}
      />
    );
  } else if (schema.type === 'string') {
    const text = value === undefined || value === null ? '' : String(value);
    control = LONG_TEXT.test(name) ? (
      <textarea id={id} rows={4} className={cn(INPUT, 'font-mono text-xs')} value={text} onChange={(event) => onChange(event.target.value === '' && optional ? undefined : event.target.value)} />
    ) : (
      <input id={id} className={INPUT} value={text} onChange={(event) => onChange(event.target.value === '' && optional ? undefined : event.target.value)} />
    );
  } else if (schema.type === 'array' && ['string', 'integer', 'number'].includes(SchemaDefaults.resolve(schema.items ?? {}, root).type ?? '')) {
    control = <ListInput id={id} numeric={SchemaDefaults.resolve(schema.items ?? {}, root).type !== 'string'} value={Array.isArray(value) ? value : []} onChange={onChange} />;
  } else {
    control = <JsonInput id={id} value={value} onChange={onChange} />;
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-baseline justify-between gap-2 text-xs font-medium text-ink-soft">
        <span>
          {label}
          {required && <span className="text-fail"> *</span>}
        </span>
        <span className="font-mono text-[10px] text-ink-muted">{name}</span>
      </label>
      {control}
      {schema.description && <p className="mt-1 text-[11px] text-ink-muted">{schema.description}</p>}
      {missing && <p className="mt-1 text-[11px] text-fail">{t('Required.')}</p>}
    </div>
  );
}

/** A list as one item per line. */
function ListInput({ id, numeric, value, onChange }: { id: string; numeric: boolean; value: unknown[]; onChange: (value: unknown) => void }) {
  const [text, setText] = useState(value.join('\n'));
  const commit = (next: string) => {
    setText(next);
    const items = next.split('\n').map((line) => line.trim()).filter(Boolean);
    onChange(items.length ? items.map((item) => (numeric ? Number(item) : item)) : undefined);
  };
  return (
    <>
      <textarea id={id} rows={3} className={cn(INPUT, 'font-mono text-xs')} value={text} onChange={(event) => commit(event.target.value)} />
      <p className="mt-0.5 text-[10px] text-ink-muted">{t('One item per line.')}</p>
    </>
  );
}

/** Any other shape as JSON, applied when it parses. */
function JsonInput({ id, value, onChange }: { id: string; value: unknown; onChange: (value: unknown) => void }) {
  const [text, setText] = useState(value === undefined ? '' : JSON.stringify(value, null, 2));
  const [error, setError] = useState<string | null>(null);
  const commit = (next: string) => {
    setText(next);
    if (next.trim() === '') {
      setError(null);
      onChange(undefined);
      return;
    }
    try {
      onChange(JSON.parse(next));
      setError(null);
    } catch {
      setError('Not valid JSON.');
    }
  };
  return (
    <>
      <textarea id={id} rows={5} className={cn(INPUT, 'font-mono text-xs')} value={text} onChange={(event) => commit(event.target.value)} />
      {error && <p className="mt-1 text-[11px] text-fail">{error}</p>}
    </>
  );
}
