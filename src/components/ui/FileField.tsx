import { FileCheck2, FileUp } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';

const KB = 1024;

function size(bytes: number): string {
  return bytes < KB * KB ? t('{0} KB', Math.max(1, Math.ceil(bytes / KB))) : t('{0} MB', (bytes / KB / KB).toFixed(1));
}

interface FileFieldProps {
  label: string;
  hint?: ReactNode;
  accept: string;
  /** The chosen file. Null empties the field, so the same file can be chosen again. */
  file: File | null;
  onFile: (file: File | null) => void;
}

/** One file: click or drop. The field shows the name and size of the chosen file. */
export function FileField({ label, hint, accept, file, onFile }: FileFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file && input.current) input.current.value = '';
  }, [file]);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div
        className={cn(
          'relative flex min-h-14 items-center gap-3 rounded-lg border px-3 py-2 text-sm transition focus-within:border-primary-400',
          file ? 'border-pass bg-pass-bg/45' : 'border-dashed border-line-strong bg-canvas hover:border-primary-400',
        )}
      >
        {file ? <FileCheck2 aria-hidden className="size-5 shrink-0 text-pass" /> : <FileUp aria-hidden className="size-5 shrink-0 text-ink-muted" />}
        <span role="status" className="min-w-0 flex-1">
          {file ? (
            <span key={file.name} className="eb-pop block">
              <span className="block truncate font-semibold text-strong">{file.name}</span>
              <span className="block text-xs text-ink-muted">{t('{0} · ready to upload', size(file.size))}</span>
            </span>
          ) : (
            <span className="text-ink-soft">{t('Choose a file or drop it here')}</span>
          )}
        </span>
        {file && (
          <span aria-hidden className="shrink-0 text-xs text-link">
            {t('Change')}
          </span>
        )}
        {/* The input covers the box: the browser itself handles the click and the drop. */}
        <input
          ref={input}
          id={id}
          type="file"
          accept={accept}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => onFile(event.target.files?.[0] ?? null)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
