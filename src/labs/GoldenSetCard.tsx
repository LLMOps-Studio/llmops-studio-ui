import { DatabaseZap } from 'lucide-react';
import { useState } from 'react';
import { useAppendAssetRows, useAssets, useCreateAsset } from '../api/queries';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, SelectField, TextField } from '../components/ui';

const NEW = 'new';

/**
 * Adds rows to a dataset of the project: a new version of a dataset that
 * exists, or version 1 of a new one. Hidden for a user who cannot write
 * datasets.
 */
export function GoldenSetCard({ rows, note, what }: { rows: Record<string, unknown>[]; note: string; what: string }) {
  const canWrite = useAccess()?.can('asset.write') ?? false;
  const datasets = useAssets('dataset');
  const append = useAppendAssetRows();
  const create = useCreateAsset();
  const [target, setTarget] = useState(NEW);
  const [name, setName] = useState('memory-golden');
  const [saved, setSaved] = useState('');
  if (!canWrite) return null;

  const add = async () => {
    setSaved('');
    if (target === NEW) {
      const content = rows.map((row) => JSON.stringify(row)).join('\n') + '\n';
      const file = new File([content], `${name}.jsonl`, { type: 'application/jsonl' });
      const asset = await create.mutateAsync({ kind: 'dataset', name, file, description: note });
      setTarget(String(asset.id));
      setSaved(`Dataset ${asset.name} v1 saved with ${rows.length} row${rows.length === 1 ? '' : 's'}.`);
    } else {
      const version = await append.mutateAsync({ id: Number(target), rows, note });
      setSaved(`Version ${version.number} saved: ${version.rows} rows.`);
    }
  };

  return (
    <Card>
      <CardHeader title="Golden set" />
      <div className="space-y-3 p-4">
        <p className="text-sm text-ink-soft">
          {rows.length === 0 ? `Mark ${what} as wrong to add them to a dataset.` : `${rows.length} ${what} marked wrong.`}
        </p>
        <SelectField label="Dataset" value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value={NEW}>New dataset…</option>
          {(datasets.data ?? []).map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.name} · v{asset.latest?.number}
            </option>
          ))}
        </SelectField>
        {target === NEW && <TextField label="Dataset name" value={name} onChange={(event) => setName(event.target.value)} />}
        <Button
          variant="primary"
          size="sm"
          onClick={() => void add().catch(() => undefined)}
          busy={append.isPending || create.isPending}
          disabled={rows.length === 0 || !name}
        >
          <DatabaseZap aria-hidden className="size-4" /> Add to golden set
        </Button>
        {saved && <p className="text-sm text-pass">{saved}</p>}
        {(append.error ?? create.error) && <ErrorState error={append.error ?? create.error} />}
        <p className="text-xs text-ink-muted">Each add is a new dataset version. Fill in the label of the new rows on the Datasets page.</p>
      </div>
    </Card>
  );
}
