import { Button, Mono, useToast } from './ui';
import { t } from '../i18n';

/** The address of a page of this app, for a link that a person sends. */
export function appUrl(path: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/?$/, '/')}${path}`;
}

/** A link that the server shows one time, with a copy button. */
export function CopyLink({ link }: { link: string }) {
  const toast = useToast();
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    toast(t('Link copied.'), 'success');
  };
  return (
    <div role="status" className="eb-pop flex flex-col gap-2 border-t border-line bg-amber-soft px-[18px] py-3">
      <span className="text-xs font-semibold text-link">{t('Copy the link now. It is not shown again.')}</span>
      <div className="flex items-center gap-2">
        <Mono className="min-w-0 flex-1 truncate text-xs">{link}</Mono>
        <Button size="sm" variant="primary" onClick={() => void copy()}>
          {t('Copy')}
        </Button>
      </div>
    </div>
  );
}
