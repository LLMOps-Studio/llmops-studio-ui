import { useModels } from '../api/queries';
import { SelectField, TextField } from '../components/ui';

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
        placeholder="default model of the lab"
        hint={models.isPending ? 'Loading the models of the gateway…' : 'The gateway does not list models. Type a name, or leave empty.'}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <SelectField label={label} value={value} onChange={(event) => onChange(event.target.value)} hint="Sent to the lab API with each call.">
      <option value="">default model of the lab</option>
      {names.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}
