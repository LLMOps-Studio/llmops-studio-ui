import { useState, type FormEvent } from 'react';
import { useCheckServices, useRemoveCheckService, useSaveCheckService, useTestCheckService } from '../api/suites';
import type { CheckServiceCreated, CheckServiceRecord } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Mono, StateChip, TextField, useToast, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';

const STATES: Record<CheckServiceRecord['state'], { word: string; tone: StateTone }> = {
  asked: { word: t('WAITS FOR ADMIN'), tone: 'wait' },
  allowed: { word: t('ALLOWED'), tone: 'good' },
  refused: { word: t('REFUSED'), tone: 'bad' },
};

/** The own check services of a project: address, permission of the admin, a test. */
export function CheckServicesCard({ project, team }: { project: string; team: string | null }) {
  const services = useCheckServices(project);
  const canEdit = useAccess()?.canIn('agent.update', team, project) ?? false;
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<CheckServiceCreated | null>(null);
  return (
    <Card>
      <CardHeader
        title={t('Own check services')}
        note={t('of the project {0}', project)}
        actions={
          canEdit && (
            <Button size="sm" aria-expanded={adding} onClick={() => setAdding(!adding)}>
              {t('Add a service')}
            </Button>
          )
        }
      />
      {created?.secret && (
        <div role="status" className="grid gap-2 border-t border-line bg-amber-soft/45 px-[18px] py-3 text-[13px]">
          <b className="text-strong">{t('Secret of {0}. Copy it now, it is not shown again.', created.name)}</b>
          <Mono className="break-all">{created.secret}</Mono>
          <span className="text-xs text-ink-muted">{t('Each request has the header X-Evenbeam-Signature, made with this secret. Your service can check it.')}</span>
          <Button size="sm" className="justify-self-start" onClick={() => setCreated(null)}>
            {t('Done')}
          </Button>
        </div>
      )}
      {adding && (
        <ServiceForm
          project={project}
          onSaved={(service) => {
            setAdding(false);
            setCreated(service);
          }}
        />
      )}
      {services.error ? (
        <ErrorState error={services.error} />
      ) : services.data?.length ? (
        <ul>
          {services.data.map((service) => (
            <ServiceRow key={service.name} project={project} service={service} canEdit={canEdit} />
          ))}
        </ul>
      ) : (
        !adding && <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No service yet.')}</p>
      )}
    </Card>
  );
}

function ServiceForm({ project, onSaved }: { project: string; onSaved: (service: CheckServiceCreated) => void }) {
  const save = useSaveCheckService(project);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ name: name.trim(), url: url.trim() }, { onSuccess: onSaved });
  };
  return (
    <form onSubmit={submit} aria-label={t('Add a service')} className="grid gap-4 border-t border-line p-[18px]">
      <TextField label={t('Name')} value={name} placeholder="tone" onChange={(event) => setName(event.target.value.toLowerCase())} />
      <TextField
        label={t('Address')}
        type="url"
        value={url}
        placeholder="https://checks.example.com/tone"
        onChange={(event) => setUrl(event.target.value)}
        hint={t('An admin must allow a new address once. An address with the same name is replaced and gets a new secret.')}
        error={save.error?.message}
      />
      <Button type="submit" variant="primary" className="justify-self-start" busy={save.isPending} disabled={!name.trim() || !/^https?:\/\/\S+/.test(url.trim())}>
        {t('Save')}
      </Button>
    </form>
  );
}

function ServiceRow({ project, service, canEdit }: { project: string; service: CheckServiceRecord; canEdit: boolean }) {
  const test = useTestCheckService(project);
  const remove = useRemoveCheckService(project);
  const toast = useToast();
  const [trying, setTrying] = useState(false);
  const [answer, setAnswer] = useState('');
  const state = STATES[service.state];
  return (
    <li className="grid gap-3 border-t border-line px-[18px] py-2.5 text-[13px]">
      <div className="flex min-h-9 flex-wrap items-center gap-3">
        <span className="min-w-36 flex-1">
          <span className="block font-semibold text-strong">{service.name}</span>
          <Mono className="text-xs text-ink-muted">{service.host}</Mono>
        </span>
        <StateChip tone={state.tone}>{state.word}</StateChip>
        {canEdit && (
          <>
            <Button size="sm" aria-expanded={trying} disabled={service.state !== 'allowed'} onClick={() => setTrying(!trying)}>
              {t('Test')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              busy={remove.isPending}
              aria-label={t('Remove {0}', service.name)}
              onClick={() => remove.mutate(service.name, { onError: (error) => toast(error.message, 'error') })}
            >
              {t('Remove')}
            </Button>
          </>
        )}
      </div>
      {trying && (
        <div className="grid gap-3">
          <TextField label={t('An answer to test')} value={answer} onChange={(event) => setAnswer(event.target.value)} error={test.error?.message} />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="primary" busy={test.isPending} disabled={!answer.trim()} onClick={() => test.mutate({ name: service.name, question: '', answer })}>
              {t('Send')}
            </Button>
            {test.data && (
              <span role="status" className="flex items-center gap-2">
                <StateChip tone={test.data.good ? 'good' : 'bad'}>{test.data.good ? t('GOOD') : t('BAD')}</StateChip>
                {test.data.text}
                {test.data.latency_s != null && <span className="text-xs text-ink-muted">{formatSeconds(test.data.latency_s)}</span>}
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
