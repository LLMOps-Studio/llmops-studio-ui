import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useOperation, useSaveOperation } from '../api/platform';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, StateBar, StateChip, Table, Td, TextField, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { HOURS } from '../operate/hours';
import { OperationField } from '../operate/OperationField';

const AT_ONCE: [what: string, where: string, to: string, when: string][] = [
  [t('Model provider, key, price'), t('Operate, Providers'), '/providers', t('NEXT CALL')],
  [t('Local only or allowlist'), t('Operate, Providers'), '/providers', t('NEXT CALL')],
  [t('Your own gate, limits'), t('Data, Suites'), '/suites', t('NEXT GATE')],
  [t('Labs on, asleep, off'), t('Operate, Labs'), '/operate/labs', t('AT ONCE')],
  [t('Hour and rules of the night'), t('Operate, Checks'), '/checks', t('NEXT NIGHT')],
  [t('Teams, roles, projects, quotas'), t('Operate, Teams'), '/teams', t('AT ONCE')],
  [t('Message channels'), t('Operate, Teams'), '/teams?tab=messages', t('NEXT MESSAGE')],
  [t('Runs at the same time'), t('this page'), '/settings', t('NEXT RUN')],
];

/** What an admin changes without a restart (canvas: Operate, Settings). */
export function SettingsPage() {
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const settings = useOperation(admin);
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Settings')} />
      <OperateTabs />
      {!admin ? (
        <Card>
          <EmptyState title={t('Only an admin changes these settings.')} />
        </Card>
      ) : settings.error ? (
        <ErrorState error={settings.error} />
      ) : (
        <>
          <StateBar label={t('State')} state={t('NO RESTART')} tone="good" line={t('a change here is in use at once, and running gates finish with the old value')} />
          <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-3.5">
              <Card className="overflow-hidden">
                <CardHeader title={t('Changes that work at once')} />
                <Table>
                  <thead>
                    <tr>
                      <Th>{t('What')}</Th>
                      <Th>{t('Where')}</Th>
                      <Th>{t('In use')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {AT_ONCE.map(([what, where, to, when]) => (
                      <tr key={what}>
                        <Td className="font-semibold text-strong">{what}</Td>
                        <Td>
                          <Link to={to} className="text-link hover:underline">
                            {where}
                          </Link>
                        </Td>
                        <Td>
                          <StateChip tone="good">{when}</StateChip>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <Card className="overflow-hidden">
                <CardHeader title={t('Only these need the terminal')} />
                <Table>
                  <tbody>
                    {[
                      [t('A new Evenbeam version'), t('work in the queue continues after it')],
                      [t('Database address, ports, HTTPS'), t('set once, at the installation')],
                      [t('More workers'), t('the running ones do not stop')],
                    ].map(([what, why]) => (
                      <tr key={what}>
                        <Td className="font-semibold text-strong">{what}</Td>
                        <Td className="text-ink-muted">{why}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </div>
            <div className="flex min-w-0 flex-col gap-3.5">
              <Card>
                <CardHeader title={t('Runs')} />
                <div className="grid gap-4 border-t border-line p-[18px]">
                  <OperationField name="max_running" label={t('At the same time')} options={[1, 2, 4, 8, 16].map((value) => ({ value, label: String(value) }))} />
                  <OperationField
                    name="max_running_per_project"
                    label={t('Of one project')}
                    hint={t('The others wait in the queue.')}
                    options={[1, 2, 4, 8].map((value) => ({ value, label: String(value) }))}
                  />
                </div>
              </Card>
              <Card>
                <CardHeader title={t('Messages')} />
                <div className="grid gap-4 border-t border-line p-[18px]">
                  <OperationField name="morning_hour_utc" label={t('Morning message at')} hint={t('Your local time.')} options={HOURS.map((hour) => ({ value: hour.utc, label: hour.label }))} />
                  {settings.data && <PublicAddress key={settings.data.public_url} value={settings.data.public_url ?? ''} />}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </Page>
  );
}

function PublicAddress({ value }: { value: string }) {
  const save = useSaveOperation();
  const toast = useToast();
  const [url, setUrl] = useState(value);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ public_url: url.trim() }, { onSuccess: () => toast(t('Saved, in use now.'), 'success') });
  };
  return (
    <form onSubmit={submit} className="grid gap-2.5">
      <TextField
        label={t('Address of this Evenbeam')}
        value={url}
        placeholder={window.location.origin}
        onChange={(event) => setUrl(event.target.value)}
        hint={t('A link in a message opens this address.')}
        error={save.error?.message}
      />
      {url.trim() !== value && (
        <Button type="submit" busy={save.isPending}>
          {t('Save')}
        </Button>
      )}
    </form>
  );
}
