import { useState, type FormEvent } from 'react';
import { useAddNote, useNotes } from '../api/queries';
import type { NoteTarget } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Spinner, TextAreaField, useToast } from '../components/ui';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

/**
 * Plain notes on an agent, a version, a gate run or a dataset version.
 * Every member of the project reads them; a reviewer or more writes them.
 * A note never changes; there are no threads and no notifications.
 */
export function NotesCard({ project, team, kind, target, title }: { project: string; team: string | null; kind: NoteTarget; target: string; title: string }) {
  const access = useAccess();
  const notes = useNotes(project, kind, target);
  const add = useAddNote(project);
  const toast = useToast();
  const [body, setBody] = useState('');
  const canWrite = access?.canIn('note.write', team, project) ?? false;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(
      { target_kind: kind, target, body: body.trim() },
      {
        onSuccess: () => setBody(''),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  return (
    <Card>
      <CardHeader title={title} />
      {notes.error ? (
        <ErrorState error={notes.error} />
      ) : notes.isPending ? (
        <Spinner />
      ) : notes.data.length === 0 ? (
        <EmptyState title={t('No notes.')} />
      ) : (
        <ul className="divide-y divide-line">
          {notes.data.map((note) => (
            <li key={note.id} className="px-4 py-3 text-sm">
              <p className="whitespace-pre-wrap text-ink">{note.body}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {note.author ?? t('a removed user')} · {formatDate(note.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <form onSubmit={submit} className="grid gap-3 border-t border-line p-4">
          <TextAreaField label={t('New note')} required rows={3} maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} />
          <div>
            <Button type="submit" variant="primary" busy={add.isPending} disabled={!body.trim()}>
              {t('Add note')}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
