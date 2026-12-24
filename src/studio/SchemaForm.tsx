import { RotateCcw } from 'lucide-react';
import { useId, useRef, useState } from 'react';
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
  /** Where the value of a field comes from, in a few words. */
  source?: (field: string) => string | undefined;
  /** The values that the workflow started with; Restore brings them back. */
  original?: Record<string, unknown>;
}

/**
 * A form for a node config, built from its JSON Schema: text, numbers,
 * booleans, enums, lists (one item per line) and JSON for other shapes.
 * The server checks the config again before the run starts.
 */
export function SchemaForm({ schema, value, onChange, source, original }: SchemaFormProps) {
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
          source={source?.(name)}
          original={original?.[name]}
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
  source?: string;
  original?: unknown;
  onChange: (value: unknown) => void;
}

const INPUT = 'w-full rounded-md border border-line-strong bg-canvas px-2 py-1.5 text-sm text-ink focus:border-primary-400 focus:outline-none';

function SchemaField({ name, field, root, required, value, source, original, onChange }: SchemaFieldProps) {
  const id = useId();
  // The value when the panel opened: what the user sees as "before".
  const opened = useRef(value);
  const [broken, setBroken] = useState(false);
  // A new number draws the text boxes again with the restored value.
  const [round, setRound] = useState(0);
  const { schema, nullable } = SchemaDefaults.unwrap(field, root);
  const label = schema.title ?? name;
  const missing = required && (value === undefined || value === '' || (Array.isArray(value) && value.length === 0));
  const optional = nullable || !required;

  const before = [original, opened.current, schema.default].find((item) => !SchemaDefaults.isEmpty(item));
  const changed = broken || JSON.stringify(value ?? null) !== JSON.stringify(before ?? null);
  const shaped = schema.type === 'object' || schema.type === 'array';
  const offer = before !== undefined ? changed && t('Restore') : shaped && SchemaDefaults.isEmpty(value) && t('Fill an example');
  const restore = () => {
    onChange(structuredClone(before ?? SchemaDefaults.example(field, root)));
    setBroken(false);
    setRound(round + 1);
  };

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
    control = <ListInput key={round} id={id} numeric={SchemaDefaults.resolve(schema.items ?? {}, root).type !== 'string'} value={Array.isArray(value) ? value : []} onChange={onChange} />;
  } else {
    control = <JsonInput key={round} id={id} value={value} onChange={onChange} onBroken={setBroken} />;
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-baseline justify-between gap-2 text-xs font-medium text-ink-soft">
        <span>
          {label}
          {required && <span className="text-fail"> *</span>}
        </span>
        <span className={source ? 'text-[11px] text-link' : 'font-mono text-[10px] text-ink-muted'} title={name}>
          {source ?? name}
        </span>
      </label>
      {control}
      {offer && (
        <button type="button" onClick={restore} aria-label={`${offer}: ${label}`} className="mt-1 inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md text-xs text-link hover:underline">
          <RotateCcw aria-hidden className="size-3.5" /> {offer}
        </button>
      )}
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
function JsonInput({ id, value, onChange, onBroken }: { id: string; value: unknown; onChange: (value: unknown) => void; onBroken: (broken: boolean) => void }) {
  const [text, setText] = useState(value === undefined ? '' : JSON.stringify(value, null, 2));
  const [error, setError] = useState<string | null>(null);
  const commit = (next: string) => {
    setText(next);
    if (next.trim() === '') {
      setError(null);
      onBroken(false);
      onChange(undefined);
      return;
    }
    try {
      onChange(JSON.parse(next));
      setError(null);
      onBroken(false);
    } catch {
      setError(t('Not valid JSON.'));
      onBroken(true);
    }
  };
  return (
    <>
      <textarea id={id} rows={5} className={cn(INPUT, 'font-mono text-xs')} value={text} onChange={(event) => commit(event.target.value)} />
      {error && <p className="mt-1 text-[11px] text-fail">{error}</p>}
    </>
  );
}
