import { Pencil, Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAddAssetRows, useAssetRows } from '../api/queries';
import type { AssetVersionCreated } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, Spinner, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

type Row = Record<string, unknown>;

/** One row while it is edited: its JSON text and the parse error, if any. */
interface Draft {
  text: string;
  error: string | null;
}

/**
 * The rows of one dataset version. Edits stay in the page until "Save as
 * new version"; the version itself never changes, so earlier gates keep
 * pointing at the rows they used.
 */
export function RowEditor({
  assetId,
  number,
  canWrite,
  onSaved,
}: {
  assetId: number;
  number: number;
  canWrite: boolean;
  onSaved: (version: AssetVersionCreated) => void;
}) {
  const rows = useAssetRows(assetId, number);
  if (rows.error) return <ErrorState error={rows.error} />;
  if (!rows.data) return <Spinner />;
  // key: another version starts a fresh edit. A version never changes, so a reload keeps the edits.
  return (
    <EditableRows
      key={`${assetId}-${number}`}
      assetId={assetId}
      number={number}
      initial={rows.data.rows}
      complete={rows.data.total === rows.data.rows.length}
      total={rows.data.total}
      canWrite={canWrite}
      onSaved={onSaved}
    />
  );
}

function EditableRows({
  assetId,
  number,
  initial,
  complete,
  total,
  canWrite,
  onSaved,
}: {
  assetId: number;
  number: number;
  initial: Row[];
  complete: boolean;
  total: number;
  canWrite: boolean;
  onSaved: (version: AssetVersionCreated) => void;
}) {
  const toast = useToast();
  const save = useAddAssetRows();
  const [rows, setRows] = useState<Row[]>(initial);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [note, setNote] = useState('');
  const changed = rows !== initial;
  const editable = canWrite && complete;
  const open = Object.keys(drafts).length > 0;

  const edit = (index: number) =>
    setDrafts((current) => ({
      ...current,
      [index]: { text: JSON.stringify(rows[index], null, 2), error: null },
    }));
  const apply = (index: number) => {
    const draft = drafts[index];
    try {
      const value: unknown = JSON.parse(draft.text);
      if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('A row must be a JSON object.');
      setRows((current) => current.map((row, at) => (at === index ? (value as Row) : row)));
      setDrafts(({ [index]: _, ...rest }) => rest);
    } catch (error) {
      setDrafts((current) => ({
        ...current,
        [index]: { ...draft, error: (error as Error).message },
      }));
    }
  };
  const remove = (index: number) => {
    setRows((current) => current.filter((_, at) => at !== index));
    setDrafts({});
  };
  const add = () => {
    const template = Object.fromEntries(Object.keys(rows[0] ?? {}).map((key) => [key, '']));
    setRows((current) => [...current, template]);
    setDrafts((current) => ({
      ...current,
      [rows.length]: { text: JSON.stringify(template, null, 2), error: null },
    }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { id: assetId, rows, note },
      {
        onSuccess: (version) => {
          toast(version.created ? t('Version {0} saved.', version.number) : t('Same rows as version {0}: no new version.', version.number), 'success');
          onSaved(version);
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader
        title={t('Rows of version {0}', number)}
        actions={<span className="text-xs text-ink-muted">{changed ? t('{0} rows, not saved', rows.length) : t('{0} rows', total)}</span>}
      />
      {canWrite && !complete && (
        <p className="px-4 pt-3 text-xs text-ink-muted">
          {t('This version has')} {total} {t('rows; the editor shows the first')} {initial.length}{t('. Upload a new file to change it.')}
        </p>
      )}
      <ol className="max-h-[32rem] divide-y divide-line overflow-auto">
        {rows.map((row, index) => (
          <li key={index} className="flex items-start gap-3 px-4 py-2">
            <span className="w-8 shrink-0 pt-1 text-right font-mono text-xs text-ink-muted">{index + 1}</span>
            {drafts[index] ? (
              <div className="flex-1 space-y-2">
                <textarea
                  aria-label={t('Row {0} JSON', index + 1)}
                  rows={Math.min(10, drafts[index].text.split('\n').length + 1)}
                  className="w-full rounded-md border border-line-strong bg-canvas p-2 font-mono text-xs text-ink focus:border-primary-400 focus:outline-none"
                  value={drafts[index].text}
                  onChange={(event) =>
                    setDrafts((current) => ({
                      ...current,
                      [index]: { text: event.target.value, error: null },
                    }))
                  }
                />
                {drafts[index].error && <p className="text-xs text-fail">{drafts[index].error}</p>}
                <Button size="sm" onClick={() => apply(index)}>
                  {t('Apply')}
                </Button>
              </div>
            ) : (
              <Mono className="flex-1 break-all pt-1 text-xs">{JSON.stringify(row)}</Mono>
            )}
            {editable && !drafts[index] && (
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" aria-label={t('Edit row {0}', index + 1)} onClick={() => edit(index)}>
                  <Pencil aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('Delete row {0}', index + 1)} onClick={() => remove(index)}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {editable && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-t border-line p-4">
          <Button size="sm" onClick={add}>
            <Plus aria-hidden className="size-4" /> {t('Add row')}
          </Button>
          <div className="min-w-64 flex-1">
            <TextField label={t('Note')} value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('What changed and why')} />
          </div>
          <Button size="sm" variant="ghost" disabled={!changed} onClick={() => (setRows(initial), setDrafts({}))}>
            <Undo2 aria-hidden className="size-4" /> {t('Discard')}
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!changed || open || rows.length === 0}>
            <Save aria-hidden className="size-4" /> {t('Save as new version')}
          </Button>
          {save.error && (
            <div className="w-full">
              <ErrorState error={save.error} />
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
