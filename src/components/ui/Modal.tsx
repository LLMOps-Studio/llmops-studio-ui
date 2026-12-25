import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';
import { t } from '../../i18n';

/**
 * A pop-up window over the page. It is in document.body, so no card hides it.
 * Escape, the close button and a click on the dark backdrop close it.
 */
export function Modal({ title, onClose, children, wide = false, size, bare = false }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; size?: 'xl'; bare?: boolean }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const first = box.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (first ?? box.current)?.focus();
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      before?.focus();
    };
  }, []);
  return createPortal(
    <div
      className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-[rgba(2,6,23,.6)] p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        className={cn(
          'eb-pop relative flex max-h-[calc(100vh-2rem)] w-full flex-col overflow-y-auto rounded-2xl outline-none',
          !bare && 'border border-line-strong bg-pop shadow-[0_24px_64px_rgba(2,6,23,.5)]',
          size === 'xl' ? 'max-w-6xl' : wide ? 'max-w-4xl' : 'max-w-lg',
        )}
      >
        {bare ? (
          <>
            <span id={id} className="sr-only">
              {title}
            </span>
            <button
              type="button"
              data-close
              aria-label={t('Close')}
              onClick={onClose}
              className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-well hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
            <div className="[&>*]:bg-pop">{children}</div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 px-5 pt-4 pb-2">
              <h2 id={id} className="text-base font-semibold text-strong">
                {title}
              </h2>
              <span className="flex-1" />
              <button type="button" data-close aria-label={t('Close')} onClick={onClose} className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-well hover:text-ink">
                <X aria-hidden className="size-4" />
              </button>
            </div>
            <div className="px-5 pb-5">{children}</div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
