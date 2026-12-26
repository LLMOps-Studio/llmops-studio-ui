import { useOperation, useSaveOperation } from '../api/platform';
import type { OperationSettings } from '../api/types';
import { SelectField, useToast } from '../components/ui';
import { t } from '../i18n';

type NumberName = { [K in keyof OperationSettings]-?: NonNullable<OperationSettings[K]> extends number ? K : never }[keyof OperationSettings];

/** One setting of the platform as a list of choices. A choice is saved and in use at once. */
export function OperationField({ name, label, hint, options }: { name: NumberName; label: string; hint?: string; options: { value: number; label: string }[] }) {
  const settings = useOperation().data;
  const save = useSaveOperation();
  const toast = useToast();
  const value = settings?.[name];
  const known = value === undefined || options.some((option) => option.value === value);
  return (
    <SelectField
      label={label}
      hint={hint}
      value={value ?? ''}
      disabled={value === undefined || save.isPending}
      onChange={(event) => save.mutate({ [name]: Number(event.target.value) }, { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') })}
    >
      {!known && <option value={value}>{value}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}
