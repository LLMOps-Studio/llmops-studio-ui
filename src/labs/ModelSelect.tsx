import { useModels } from '../api/queries';
import { SelectField, TextField } from '../components/ui';
import { t } from '../i18n';

/**
 * The model of a lab call, from the gateway's model list. Without the
 * gateway the user types a name; an empty value uses the lab's default.
 */
export function ModelSelect({ value, onChange, label = 'Model' }: { value: string; onChange: (model: string) => void; label?: string }) {
  const models = useModels();
  const names = models.data?.models ?? [];
  if (!names.length) {
    return (
      <TextField
        label={label}
        value={value}
        placeholder={t('default model of the lab')}
        hint={models.isPending ? t('Loading the models of the gateway…') : t('The gateway does not list models. Type a name, or leave empty.')}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)} hint={t('Sent to the lab API with each call.')}>
      <option value="">{t('default model of the lab')}</option>
      {names.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}
