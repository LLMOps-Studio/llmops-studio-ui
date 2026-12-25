import { useState, type FormEvent } from 'react';
import { useAddModel, useAddProvider, useRemoveModel, useRemoveProviderKey, useSetProviderKey, useUpstreamModels } from '../api/platform';
import type { ProviderReport, ProviderStatus } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, SelectField, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';

/** The key of a provider. It is stored encrypted and never shown again. */
export function KeyForm({ provider, onDone }: { provider: ProviderStatus; onDone: () => void }) {
  const save = useSetProviderKey();
  const remove = useRemoveProviderKey();
  const toast = useToast();
  const [key, setKey] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: provider.name, key: key.trim() },
      {
        onSuccess: () => {
          toast(t('Key saved. The next call uses it.'), 'success');
          onDone();
        },
      },
    );
  };
  return (
    <Card className="eb-enter border-primary-500" aria-label={t('Key for {0}', provider.name)}>
      <CardHeader title={t('Key for {0}', provider.name)} />
      <form onSubmit={submit} className="grid gap-4 border-t border-line p-[18px]">
        <TextField
          label={t('API key')}
          type="password"
          autoComplete="off"
          autoFocus
          value={key}
          onChange={(event) => setKey(event.target.value)}
          hint={t('Stored encrypted. The app never shows it again.')}
          error={(save.error ?? remove.error)?.message}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" busy={save.isPending} disabled={key.trim().length < 8}>
            {t('Save')}
          </Button>
          <Button onClick={onDone}>{t('Cancel')}</Button>
          {provider.key_source === 'app' && (
            <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate(provider.name, { onSuccess: onDone })}>
              {t('Remove the key')}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

/** A provider with the API of OpenAI at another address. */
export function AddProviderForm({ onDone }: { onDone: (name: string) => void }) {
  const add = useAddProvider();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ name: name.trim(), url: url.trim() }, { onSuccess: () => onDone(name.trim()) });
  };
  return (
    <form onSubmit={submit} aria-label={t('Add a provider')} className="grid gap-4 border-t border-line p-[18px] sm:grid-cols-[1fr_2fr_auto] sm:items-start">
      <TextField label={t('Name')} value={name} placeholder="mistral" onChange={(event) => setName(event.target.value.toLowerCase())} />
      <TextField
        label={t('Address of the API')}
        value={url}
        placeholder="https://api.example.com/v1"
        onChange={(event) => setUrl(event.target.value)}
        hint={t('A service with the API of OpenAI.')}
        error={add.error?.message}
      />
      <Button type="submit" variant="primary" className="sm:mt-[26px]" busy={add.isPending} disabled={!name.trim() || !/^https?:\/\/\S+/.test(url.trim())}>
        {t('Add')}
      </Button>
    </form>
  );
}

/** The models of remote providers that the app offers; a model of Ollama needs no entry. */
export function RemoteModels({ report }: { report: ProviderReport }) {
  const remote = report.providers.filter((provider) => provider.added || (!provider.local && provider.key_set));
  const models = (report.models ?? []).filter((model) => report.providers.some((provider) => provider.name === model.provider && (provider.added || !provider.local)));
  const remove = useRemoveModel();
  const add = useAddModel();
  const toast = useToast();
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [name, setName] = useState('');
  const offered = useUpstreamModels(provider);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(
      { name: name.trim() || model, provider, model },
      {
        onSuccess: () => {
          toast(t('{0} is in the model lists now.', name.trim() || model), 'success');
          setModel('');
          setName('');
        },
      },
    );
  };
  return (
    <Card className="overflow-hidden" aria-label={t('Models of the providers')}>
      <CardHeader title={t('Models of the providers')} note={t('a model of Ollama is in the lists by itself')} />
      {models.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>{t('Name in Evenbeam')}</Th>
              <Th>{t('Provider')}</Th>
              <Th>{t('Model')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {models.map((item) => (
              <tr key={item.name}>
                <Td className="font-semibold text-strong">{item.name}</Td>
                <Td>{item.provider}</Td>
                <Td>
                  <Mono className="text-xs break-all">{item.model}</Mono>
                </Td>
                <Td className="text-right">
                  {item.added && (
                    <Button size="sm" busy={remove.isPending} aria-label={t('Remove {0}', item.name)} onClick={() => remove.mutate(item.name, { onError: (error) => toast(error.message, 'error') })}>
                      {t('Remove')}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {remote.length === 0 ? (
        <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('Add a provider or the key of one first, then choose its models here.')}</p>
      ) : (
        <form onSubmit={submit} aria-label={t('Add a model')} className="grid gap-4 border-t border-line p-[18px] md:grid-cols-[1fr_1.6fr_1.2fr_auto] md:items-start">
          <SelectField
            label={t('Provider')}
            value={provider}
            onChange={(event) => {
              setProvider(event.target.value);
              setModel('');
            }}
          >
            <option value="">{t('(choose)')}</option>
            {remote.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </SelectField>
          {offered.data?.length ? (
            <SelectField label={t('Model')} value={model} onChange={(event) => setModel(event.target.value)}>
              <option value="">{t('(choose)')}</option>
              {offered.data.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
          ) : (
            <TextField
              label={t('Model')}
              value={model}
              disabled={!provider}
              onChange={(event) => setModel(event.target.value)}
              hint={offered.isFetching ? t('Loading the models of the provider…') : undefined}
              error={offered.error?.message}
            />
          )}
          <TextField label={t('Name in Evenbeam (optional)')} value={name} placeholder={model} onChange={(event) => setName(event.target.value)} />
          <Button type="submit" variant="primary" className="md:mt-[26px]" busy={add.isPending} disabled={!provider || !model.trim()}>
            {t('Add')}
          </Button>
          {add.error && (
            <div className="md:col-span-4">
              <ErrorState error={add.error} />
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
