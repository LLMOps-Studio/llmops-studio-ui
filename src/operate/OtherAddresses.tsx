import { useDecideHost, useOutbound } from '../api/platform';
import { Button, Card, CardHeader, ErrorState, StateChip, Table, Td, useToast, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

const STATES: Record<string, { word: string; tone: StateTone }> = {
  asked: { word: t('ASKED'), tone: 'wait' },
  allowed: { word: t('ALLOWED'), tone: 'good' },
  refused: { word: t('REFUSED'), tone: 'none' },
};

/** Addresses of own checks and messages: an admin allows each one (canvas: Providers). */
export function OtherAddresses() {
  const hosts = useOutbound();
  const decide = useDecideHost();
  const toast = useToast();
  const put = (host: string, state: 'allowed' | 'refused') => decide.mutate({ host, state }, { onSuccess: () => toast(`${host}: ${t(state)}`), onError: (error) => toast(error.message, 'error') });
  return (
    <Card className="overflow-hidden" aria-label={t('Other addresses')}>
      <CardHeader title={t('Other addresses')} note={t('checks and messages')} />
      {hosts.error ? (
        <ErrorState error={hosts.error} />
      ) : !hosts.data?.length ? (
        <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No check and no message uses an address yet.')}</p>
      ) : (
        <Table>
          <tbody>
            {hosts.data.map((item) => (
              <tr key={item.host}>
                <Td className="font-mono text-xs break-all text-strong">{item.host}</Td>
                <Td className="text-xs text-ink-muted">
                  {item.purpose}
                  <span className="block">{[item.asked_by, formatAgo(item.asked_at)].filter(Boolean).join(' · ')}</span>
                </Td>
                <Td>
                  <StateChip tone={STATES[item.state].tone}>{STATES[item.state].word}</StateChip>
                </Td>
                <Td>
                  <span className="flex justify-end gap-2">
                    {item.state !== 'allowed' && (
                      <Button size="sm" variant="primary" busy={decide.isPending} aria-label={t('Allow {0}', item.host)} onClick={() => put(item.host, 'allowed')}>
                        {t('Allow')}
                      </Button>
                    )}
                    {item.state !== 'refused' && (
                      <Button size="sm" busy={decide.isPending} aria-label={t('Refuse {0}', item.host)} onClick={() => put(item.host, 'refused')}>
                        {item.state === 'asked' ? t('Refuse') : t('Block')}
                      </Button>
                    )}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
