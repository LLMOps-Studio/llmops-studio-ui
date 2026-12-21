import { FolderOpen, History, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useSavedWorkflow, useSavedWorkflows } from '../api/queries';
import { Button, Spinner } from '../components/ui';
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

/** A button that lists the saved workflows; a click opens the latest version. */
export function OpenWorkflow({ onOpen }: { onOpen: (id: number, number: number) => void }) {
  const [open, setOpen] = useState(false);
  const workflows = useSavedWorkflows();
  return (
    <div className="relative">
      <Button size="sm" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <FolderOpen aria-hidden className="size-4" /> {t('Open')}
      </Button>
      {open && (
        <div role="dialog" aria-label={t('Saved workflows')} className="absolute right-0 z-20 mt-1 w-80 rounded-lg border border-line bg-surface p-1 shadow-lg">
          {workflows.isPending ? (
            <Spinner />
          ) : !workflows.data?.length ? (
            <p className="p-3 text-sm text-ink-muted">{t('No saved workflows yet. Click Save to keep this one.')}</p>
          ) : (
            <ul>
              {workflows.data.map((workflow) => (
                <li key={workflow.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-raised"
                    onClick={() => {
                      setOpen(false);
                      onOpen(workflow.id, workflow.latest.number);
                    }}
                  >
                    <span className="font-mono text-ink">{workflow.name}</span>
                    <span className="text-xs text-ink-muted">v{workflow.latest.number}</span>
                    <span className="ml-auto text-xs text-ink-muted">{formatAgo(workflow.latest.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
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
