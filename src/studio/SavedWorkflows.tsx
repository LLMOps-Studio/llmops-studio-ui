import { History, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useSavedWorkflow, useSavedWorkflows } from '../api/queries';
import { Button, Spinner } from '../components/ui';
import { ArchiveButton } from '../archive/ArchiveButton';
import { EditDescription } from '../edit/details';
import { useCanWrite } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { formatAgo } from '../lib/format';
import { t } from '../i18n';

/** The saved workflow version on the canvas. */
export interface SavedRef {
  id: number;
  name: string;
  number: number;
  /** Database id of the version, sent with a run. */
  versionId: number;
}

/** The saved workflows; a click opens the latest version. */
export function SavedList({ onOpen }: { onOpen: (id: number, number: number) => void }) {
  const workflows = useSavedWorkflows();
  const canArchive = useCanWrite('run.create');
  if (workflows.isPending) return <Spinner />;
  if (!workflows.data?.length) return <p className="p-3 text-sm text-ink-muted">{t('No saved workflows yet. Click Save to keep this one.')}</p>;
  return (
    <ul>
      {workflows.data.map((workflow) => (
        <li key={workflow.id} className="flex items-center">
          <button type="button" className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-raised" onClick={() => onOpen(workflow.id, workflow.latest.number)}>
            <span className="font-mono text-ink" title={workflow.description || undefined}>{workflow.name}</span>
            <span className="text-xs text-ink-muted">v{workflow.latest.number}</span>
            <span className="ml-auto text-xs text-ink-muted">{formatAgo(workflow.latest.created_at)}</span>
          </button>
          {canArchive && <EditDescription kind="workflow" id={workflow.id} name={workflow.name} description={workflow.description} />}
          {canArchive && <ArchiveButton small thing={{ kind: 'workflow', key: String(workflow.id) }} name={workflow.name} />}
        </li>
      ))}
    </ul>
  );
}

/** The versions of the open workflow, and a link to its runs. */
export function VersionSwitch({ saved, onOpen }: { saved: SavedRef; onOpen: (id: number, number: number) => void }) {
  const detail = useSavedWorkflow(saved.id);
  return (
    <span className="flex items-center gap-2 text-xs text-ink-muted">
      <select
        aria-label={t('Workflow version')}
        value={saved.number}
        onChange={(event) => onOpen(saved.id, Number(event.target.value))}
        className="h-7 rounded-md border border-line-strong bg-canvas px-1.5 text-xs text-ink"
      >
        {(detail.data?.history ?? [{ number: saved.number, note: '' }]).map((version) => (
          <option key={version.number} value={version.number}>
            v{version.number}
            {version.note ? ` · ${version.note}` : ''}
          </option>
        ))}
      </select>
      <Link to={`/runs?workflow=${saved.id}`} className="inline-flex items-center gap-1 hover:text-ink">
        <History aria-hidden className="size-3.5" /> {t('Runs')}
      </Link>
    </span>
  );
}

/** A note and a save button; the parent saves. */
export function SaveForm({ busy, onSave, onCancel }: { busy: boolean; onSave: (note: string) => void; onCancel: () => void }) {
  const [note, setNote] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(note.trim());
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        aria-label={t('Version note')}
        placeholder={t('What changed? (optional)')}
        value={note}
        autoFocus
        onChange={(event) => setNote(event.target.value)}
        className="h-8 w-64 rounded-md border border-line-strong bg-canvas px-2 text-sm"
      />
      <WritesTo />
      <Button size="sm" variant="primary" type="submit" busy={busy}>
        <Save aria-hidden className="size-4" /> {t('Save version')}
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel}>
        {t('Cancel')}
      </Button>
    </form>
  );
}
