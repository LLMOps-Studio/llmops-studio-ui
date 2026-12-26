import { Archive } from 'lucide-react';
import { useState } from 'react';
import { useArchive, type ThingRef } from '../api/archive';
import { Button, Modal, useToast } from '../components/ui';
import { t } from '../i18n';

interface ArchiveButtonProps {
  thing: ThingRef;
  name: string;
  /** Only the icon, for a row of a list. */
  small?: boolean;
  onDone?: () => void;
}

/** Asks once, then puts the thing away. It comes back on the page Projects. */
export function ArchiveButton({ thing, name, small = false, onDone }: ArchiveButtonProps) {
  const archive = useArchive();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const confirm = () =>
    archive.mutate(
      { ...thing, archived: true },
      {
        onSuccess: () => {
          toast(t('{0} is archived.', name), 'success');
          setAsking(false);
          onDone?.();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setAsking(true)} aria-label={t('Archive {0}', name)} title={t('Archive {0}', name)}>
        <Archive aria-hidden className="size-4" />
        {!small && t('Archive')}
      </Button>
      {asking && (
        <Modal title={t('Archive {0}?', name)} onClose={() => setAsking(false)}>
          <p className="text-sm text-ink-soft">{t('It leaves the lists. Nothing is deleted: old results stay, and you can bring it back in Operate, Projects.')}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAsking(false)}>
              {t('Cancel')}
            </Button>
            <Button variant="primary" busy={archive.isPending} onClick={confirm}>
              {t('Archive')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
