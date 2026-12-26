import { KeyRound } from 'lucide-react';
import { useAnswerPasswordLink, useMyPasswordLinks } from '../api/accounts';
import { Button, useToast } from '../components/ui';
import { formatDate } from '../lib/format';
import { t } from '../i18n';

/**
 * Tells a user that an admin made a password link for them, and that a link
 * changed the password. So nobody changes a password in secret.
 */
export function PasswordNotice() {
  const links = useMyPasswordLinks().data ?? [];
  const answer = useAnswerPasswordLink();
  const toast = useToast();
  const used = links.find((link) => link.used_at && !link.seen_at);
  const open = links.find((link) => link.open);
  const shown = used ?? open;
  if (!shown) return null;
  const admin = shown.created_by ?? t('an admin');
  const reply = (kind: 'cancel' | 'seen') =>
    answer.mutate(kind, {
      onSuccess: () => kind === 'cancel' && toast(t('The link is cancelled. Your password stays.'), 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-b border-line bg-amber-soft px-4 py-2 text-[13px] text-ink">
      <KeyRound aria-hidden className="size-4 text-link" />
      <span>
        {used
          ? t('Your password was changed on {0} with a link of {1}. Was it not you? Tell another admin.', formatDate(used.used_at!), admin)
          : t('{0} made a password link for you. Your password works until you use the link.', admin)}
      </span>
      {used ? (
        <Button size="sm" busy={answer.isPending} onClick={() => reply('seen')}>
          {t('It was me')}
        </Button>
      ) : (
        <Button size="sm" busy={answer.isPending} onClick={() => reply('cancel')}>
          {t('Cancel the link')}
        </Button>
      )}
    </div>
  );
}
