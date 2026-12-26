import { useOperation, useSaveOperation } from '../api/platform';
import { Card, CardHeader, SelectField, useToast } from '../components/ui';
import { t } from '../i18n';
import { HOURS } from './hours';
import { OperationField } from './OperationField';

/** When the nightly check runs and how long a proof is good (canvas: Operate, Checks). */
export function CheckSettings() {
  return (
    <Card>
      <CardHeader title={t('Settings')} />
      <div className="grid gap-4 border-t border-line p-[18px]">
        <NightlyStart />
        <OperationField
          name="proof_hours"
          label={t('A proof is good for')}
          hint={t('After this time without a check, a live version shows NOT CHECKED.')}
          options={[26, 50, 74].map((value) => ({ value, label: t('{0} h', value) }))}
        />
        <OperationField
          name="max_age_days"
          label={t('Remote models run again after')}
          hint={t('A provider can change a model without a new name.')}
          options={[1, 3, 7, 14, 30].map((value) => ({ value, label: value === 1 ? t('1 day') : t('{0} days', value) }))}
        />
      </div>
    </Card>
  );
}

const OFF = 'off';

/** The hour of the nightly check, or no nightly check. */
function NightlyStart() {
  const settings = useOperation().data;
  const save = useSaveOperation();
  const toast = useToast();
  const on = settings?.nightly_on ?? true;
  const choose = (value: string) =>
    save.mutate(value === OFF ? { nightly_on: false } : { nightly_on: true, nightly_hour_utc: Number(value) }, {
      onSuccess: () => toast(t('Saved, in use now.'), 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  return (
    <SelectField
      label={t('Start at')}
      hint={on ? t('Your local time.') : t('Off: a live version shows NOT CHECKED when its last gate is {0} days old.', settings?.max_age_days ?? 7)}
      value={!settings ? '' : on ? settings.nightly_hour_utc : OFF}
      disabled={!settings || save.isPending}
      onChange={(event) => choose(event.target.value)}
    >
      <option value={OFF}>{t('Off: no nightly check')}</option>
      {HOURS.map((hour) => (
        <option key={hour.utc} value={hour.utc}>
          {hour.label}
        </option>
      ))}
    </SelectField>
  );
}
