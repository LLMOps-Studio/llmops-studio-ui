import { Pencil } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ErrorState, Modal, SelectField, TextAreaField, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

export interface EditField {
  key: string;
  label: string;
  value: string;
  hint?: string;
  required?: boolean;
  /** Several lines. */
  long?: boolean;
  /** A list to choose from. */
  options?: string[];
  max?: number;
}

interface EditButtonProps {
  /** What is edited, for the title and screen readers. */
  name: string;
  fields: EditField[];
  /** Gets the fields that changed. */
  onSave: (changed: Record<string, string>) => Promise<unknown>;
  /** Only the icon, for a row of a list. */
  small?: boolean;
}

/** A pencil that opens a small form for the details of one thing. */
export function EditButton({ name, fields, onSave, small = false }: EditButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={t('Edit {0}', name)} title={t('Edit {0}', name)}>
        <Pencil aria-hidden className="size-4" />
        {!small && t('Edit')}
      </Button>
      {open && <EditForm name={name} fields={fields} onSave={onSave} onDone={() => setOpen(false)} />}
    </>
  );
}

function EditForm({ name, fields, onSave, onDone }: Omit<EditButtonProps, 'small'> & { onDone: () => void }) {
  const toast = useToast();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((field) => [field.key, field.value])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const changed = Object.fromEntries(fields.filter((field) => values[field.key].trim() !== field.value).map((field) => [field.key, values[field.key].trim()]));
  const set = (key: string, value: string) => setValues((before) => ({ ...before, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave(changed);
      toast(t('Saved.'), 'success');
      onDone();
    } catch (reason) {
      setError(reason);
      setBusy(false);
    }
  };
  return (
    <Modal title={t('Edit {0}', name)} onClose={onDone}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {fields.map(({ key, label, hint, required, long, options, max }) => {
          const common = { label, hint, required, value: values[key] };
          if (options)
            return (
              <SelectField key={key} {...common} onChange={(event) => set(key, event.target.value)}>
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectField>
            );
          if (long) return <TextAreaField key={key} {...common} rows={3} maxLength={max ?? 2000} onChange={(event) => set(key, event.target.value)} />;
          return <TextField key={key} {...common} maxLength={max ?? 200} onChange={(event) => set(key, event.target.value)} />;
        })}
        {error !== null && <ErrorState error={error} />}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onDone}>
            {t('Cancel')}
          </Button>
          <Button type="submit" variant="primary" busy={busy} disabled={Object.keys(changed).length === 0}>
            {t('Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
