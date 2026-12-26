import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { useAddNote, useChangeNote, useNotes, useRemoveNote, useSolveNote } from '../api/queries';
import type { NoteRecord, NoteTarget } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Spinner, StateChip, TextAreaField, useToast } from '../components/ui';
import { formatAgo, formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/**
 * Notes on an agent, a version, a gate run, a dataset version or an own
 * gate. Every member of the project reads them; a reviewer or more writes
 * them. The author changes and deletes an own note, a lead deletes every
 * note. A note can ask for an answer: it stays in the inbox until solved.
 */
export function NotesCard({ project, team, kind, target, title }: { project: string; team: string | null; kind: NoteTarget; target: string; title: string }) {
  const access = useAccess();
  const notes = useNotes(project, kind, target);
  const add = useAddNote();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [asks, setAsks] = useState(false);
  const canWrite = access?.canIn('note.write', team, project) ?? false;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!body.trim() || add.isPending) return;
    add.mutate(
      { project, body: { target_kind: kind, target, body: body.trim(), needs_answer: asks } },
      {
        onSuccess: () => {
          setBody('');
          setAsks(false);
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  const open = notes.data?.filter((note) => note.needs_answer && !note.solved_at).length ?? 0;

  return (
    <Card>
      <CardHeader title={title} note={open > 0 ? t('{0} need an answer', open) : notes.data?.length ? String(notes.data.length) : undefined} />
      {notes.error ? (
        <ErrorState error={notes.error} />
      ) : notes.isPending ? (
        <Spinner />
      ) : notes.data.length === 0 ? (
        <EmptyState title={t('No comments yet.')} />
      ) : (
        <ul className="flex flex-col gap-1 border-t border-line p-2">
          {notes.data.map((note) => (
            <Note key={note.id} note={note} canSolve={canWrite} />
          ))}
        </ul>
      )}
      {canWrite && (
        <form onSubmit={submit} className="grid gap-3 border-t border-line p-4">
          <CommentBox label={t('New comment')} value={body} onChange={setBody} onSend={submit} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <NeedsAnswer checked={asks} onChange={setAsks} />
            <span className="flex-1" />
            <Button type="submit" size="sm" variant="primary" busy={add.isPending} disabled={!body.trim()}>
              {t('Comment')}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

interface CommentBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSend: (event: KeyboardEvent) => void;
  onCancel?: () => void;
}

/** Ctrl+Enter sends, Escape cancels. */
function CommentBox({ label, value, onChange, onSend, onCancel }: CommentBoxProps) {
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onCancel?.();
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && value.trim()) onSend(event);
  };
  return <TextAreaField label={label} hint={t('Ctrl+Enter sends.')} rows={2} maxLength={5000} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={keys} autoFocus={Boolean(onCancel)} />;
}

function NeedsAnswer({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-8 items-center gap-2 text-[13px] text-ink-soft">
      <input type="checkbox" className="size-4 accent-[var(--color-primary-600)]" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {t('Needs an answer')}
    </label>
  );
}

function Note({ note, canSolve }: { note: NoteRecord; canSolve: boolean }) {
  const [mode, setMode] = useState<'read' | 'edit' | 'delete'>('read');
  const open = note.needs_answer && !note.solved_at;
  const author = note.author ?? t('a removed user');
  return (
    <li className={cn('flex gap-3 rounded-xl p-2.5 text-sm', open && 'bg-run-bg/40')}>
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-raised text-[11px] font-bold text-strong">
        {author.slice(0, 2).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
          <b className="text-[13px] font-semibold text-strong">{author}</b>
          <time dateTime={note.created_at} title={formatDate(note.created_at)}>
            {formatAgo(note.created_at)}
          </time>
          {note.edited_at && <span title={formatDate(note.edited_at)}>{t('edited')}</span>}
          {open && <StateChip tone="wait">{t('NEEDS AN ANSWER')}</StateChip>}
          {note.needs_answer && note.solved_at && <StateChip tone="good">{t('SOLVED')}</StateChip>}
          {note.solved_at && note.solved_by && <span>{note.solved_by}</span>}
        </div>
        {mode === 'edit' ? (
          <EditNote note={note} onDone={() => setMode('read')} />
        ) : (
          <>
            <p className="break-words whitespace-pre-wrap text-ink">{note.body}</p>
            {mode === 'delete' ? <DeleteNote note={note} onCancel={() => setMode('read')} /> : <NoteActions note={note} canSolve={canSolve} open={open} onMode={setMode} />}
          </>
        )}
      </div>
    </li>
  );
}

const ACTION = 'min-h-7 px-2 text-xs';

function NoteActions({ note, canSolve, open, onMode }: { note: NoteRecord; canSolve: boolean; open: boolean; onMode: (mode: 'edit' | 'delete') => void }) {
  const solve = useSolveNote();
  const toast = useToast();
  const canClose = note.needs_answer && canSolve;
  if (!canClose && !note.can_edit && !note.can_delete) return null;
  return (
    <div className="-ml-2 flex flex-wrap items-center gap-1">
      {canClose && (
        <Button size="sm" variant="ghost" className={ACTION} busy={solve.isPending} onClick={() => solve.mutate({ id: note.id, solved: open }, { onError: (error) => toast(error.message, 'error') })}>
          {open ? <Check aria-hidden className="size-3.5" /> : <RotateCcw aria-hidden className="size-3.5" />}
          {open ? t('Solved') : t('Open again')}
        </Button>
      )}
      {note.can_edit && (
        <Button size="sm" variant="ghost" className={ACTION} onClick={() => onMode('edit')}>
          <Pencil aria-hidden className="size-3.5" /> {t('Edit')}
        </Button>
      )}
      {note.can_delete && (
        <Button size="sm" variant="ghost" className={ACTION} onClick={() => onMode('delete')}>
          <Trash2 aria-hidden className="size-3.5" /> {t('Delete')}
        </Button>
      )}
    </div>
  );
}

function EditNote({ note, onDone }: { note: NoteRecord; onDone: () => void }) {
  const change = useChangeNote();
  const toast = useToast();
  const [body, setBody] = useState(note.body);
  const [asks, setAsks] = useState(note.needs_answer);
  const same = body.trim() === note.body && asks === note.needs_answer;
  const save = () => change.mutate({ id: note.id, body: { body: body.trim(), needs_answer: asks } }, { onSuccess: onDone, onError: (error) => toast(error.message, 'error') });
  return (
    <div className="grid gap-2">
      <CommentBox label={t('Change the comment')} value={body} onChange={setBody} onSend={save} onCancel={onDone} />
      <div className="flex flex-wrap items-center gap-2">
        <NeedsAnswer checked={asks} onChange={setAsks} />
        <span className="flex-1" />
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t('Cancel')}
        </Button>
        <Button size="sm" variant="primary" busy={change.isPending} disabled={!body.trim() || same} onClick={save}>
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}

function DeleteNote({ note, onCancel }: { note: NoteRecord; onCancel: () => void }) {
  const remove = useRemoveNote();
  const toast = useToast();
  return (
    <div role="group" aria-label={t('Delete the comment')} className="flex flex-wrap items-center gap-2 text-[13px] text-ink-soft">
      {t('Delete this comment? Nobody sees it any more.')}
      <Button size="sm" variant="danger" busy={remove.isPending} onClick={() => remove.mutate(note.id, { onError: (error) => toast(error.message, 'error') })}>
        {t('Delete')}
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel}>
        {t('Cancel')}
      </Button>
    </div>
  );
}
