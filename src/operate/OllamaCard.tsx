import { useState } from 'react';
import { useOllama, useSetOllama } from '../api/platform';
import type { OllamaReport } from '../api/types';
import { Button, Card, CardHeader, ErrorState, SelectField, Spinner, StateChip, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

/** The Ollama that answers: the built-in one or one that the user already has (canvas: Providers). */
export function OllamaCard() {
  const ollama = useOllama();
  return (
    <Card>
      <CardHeader title="Ollama" actions={ollama.data && <StateChip tone={ollama.data.connected ? 'good' : 'bad'}>{ollama.data.connected ? t('ANSWERS') : t('NO ANSWER')}</StateChip>} />
      {ollama.error ? <ErrorState error={ollama.error} /> : ollama.data ? <OllamaForm key={ollama.data.url} report={ollama.data} /> : <Spinner />}
    </Card>
  );
}

function OllamaForm({ report }: { report: OllamaReport }) {
  const save = useSetOllama();
  const toast = useToast();
  const [mine, setMine] = useState(report.changed);
  const [url, setUrl] = useState(report.changed ? report.url : (report.found[0]?.url ?? ''));
  const put = (address: string | null) => save.mutate(address, { onSuccess: () => toast(t('In use from the next call.'), 'success') });
  return (
    <div className="grid gap-4 border-t border-line p-[18px]">
      <SelectField label={t('Use')} value={mine ? 'mine' : 'built-in'} onChange={(event) => setMine(event.target.value === 'mine')}>
        <option value="built-in">{t('Built in')}</option>
        <option value="mine">{t('My own')}</option>
      </SelectField>
      {mine ? (
        <>
          <TextField
            label={t('Address')}
            value={url}
            placeholder="http://host.docker.internal:11434"
            onChange={(event) => setUrl(event.target.value)}
            hint={t('This computer or your network. It counts as local.')}
            error={save.error?.message}
          />
          {report.found.length > 0 && (
            <ul aria-label={t('Found')} className="grid gap-1.5 text-[13px]">
              {report.found.map((server) => (
                <li key={server.url} className="flex items-center gap-2">
                  <button type="button" onClick={() => setUrl(server.url)} className="min-w-0 truncate text-link hover:underline">
                    {server.url}
                  </button>
                  <span className="text-xs whitespace-nowrap text-ink-muted">{t('{0} models', server.models.length)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-ink-muted">{t('Your models stay where they are, nothing is copied. It is tested before it is used.')}</p>
          <Button variant="primary" busy={save.isPending} disabled={!url.trim() || (report.changed && url.trim() === report.url)} onClick={() => put(url.trim())}>
            {t('Test and use')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-xs text-ink-muted">{t('Evenbeam runs it and keeps the models.')}</p>
          {save.error && <ErrorState error={save.error} />}
          {report.changed && (
            <Button variant="primary" busy={save.isPending} onClick={() => put(null)}>
              {t('Use the built-in one')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
