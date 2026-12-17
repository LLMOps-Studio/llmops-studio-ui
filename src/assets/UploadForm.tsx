import { Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCreateAsset, useSuites } from '../api/queries';
import type { AssetDetail, AssetKind } from '../api/types';
import { WritesTo } from '../projects/WritesTo';
import { Button, Card, CardHeader, ErrorState, SelectField, TextField, useToast } from '../components/ui';

const ACCEPT: Record<AssetKind, string> = {
  dataset: '.jsonl',
  corpus: '.pdf,.txt',
};

/** Uploads a new dataset (JSONL) or corpus (PDF/TXT) as version 1. */
export function UploadForm({ kind, onCreated }: { kind: AssetKind; onCreated: (asset: AssetDetail) => void }) {
  const toast = useToast();
  const create = useCreateAsset();
  const suites = useSuites();
  const [name, setName] = useState('');
  const [suite, setSuite] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    create.mutate(
      { kind, name, file, suite: suite || undefined },
      {
        onSuccess: (asset) => {
          toast(`${asset.name} v1 uploaded.`, 'success');
          setName('');
          setFile(null);
          onCreated(asset);
        },
      },
    );
  };
  return (
    <Card>
      <CardHeader title={kind === 'dataset' ? 'Upload a dataset' : 'Upload a corpus'} actions={<WritesTo />} />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-3">
        <TextField label="Name" required value={name} onChange={(event) => setName(event.target.value)} hint="e.g. refund-golden" />
        <TextField
          label="File"
          type="file"
          accept={ACCEPT[kind]}
          required
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          hint={kind === 'dataset' ? 'JSONL: one JSON object per line, UTF-8, at most 10 MB.' : 'PDF or plain text, at most 10 MB.'}
          className="pt-1.5"
        />
        {kind === 'dataset' && (
          <SelectField
            label="Check for suite"
            value={suite}
            onChange={(event) => setSuite(event.target.value)}
            hint="Every row must have the fields of this suite."
          >
            <option value="">(no check)</option>
            {suites.data?.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>
        )}
        <div className="sm:col-span-3">
          {create.error && <ErrorState error={create.error} />}
          <Button type="submit" variant="primary" busy={create.isPending} disabled={!name.trim() || !file}>
            <Upload aria-hidden className="size-4" /> Upload
          </Button>
        </div>
      </form>
    </Card>
  );
}
