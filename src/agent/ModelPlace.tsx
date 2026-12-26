import { Cloud, Laptop, Server, type LucideIcon } from 'lucide-react';
import { useModels } from '../api/queries';
import type { ModelList } from '../api/types';
import { Mono } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

export type Place = NonNullable<ModelList['details']>[number];

interface Source {
  Icon: LucideIcon;
  /** The colour of the tile; white on it has a contrast over 4.5. */
  tile: string;
  text: string;
  /** The same in one sentence. */
  why: string;
}

/** This computer, an Ollama on another computer, or a provider. Null: the gateway does not tell. */
function sourceOf(place: Place | undefined): Source | null {
  if (!place || (place.local ?? null) === null) return null;
  const provider = place.provider ?? '';
  if (place.local) return { Icon: Laptop, tile: 'bg-[#15803d]', text: t('This computer'), why: t('Runs on this computer. No text leaves it.') };
  if (provider === 'ollama') return { Icon: Server, tile: 'bg-[#1d4ed8]', text: t('Your Ollama'), why: t('Runs on your Ollama on another computer. The text goes there.') };
  return { Icon: Cloud, tile: 'bg-[#7c3aed]', text: t('Cloud · {0}', provider), why: t('Runs at the provider {0}. The text leaves this computer.', provider) };
}

/** Where a model runs, as a coloured sign with its name. `bare`: only the sign, for narrow places. */
export function ModelPlace({ place, bare = false, className }: { place: Place | undefined; bare?: boolean; className?: string }) {
  const source = sourceOf(place);
  if (!source) return null;
  const { Icon, tile, text, why } = source;
  return (
    <span title={why} role={bare ? 'img' : undefined} aria-label={bare ? text : undefined} className={cn('inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-ink', className)}>
      <span aria-hidden className={cn('grid shrink-0 place-items-center text-white', tile, bare ? 'size-5 rounded-[5px]' : 'size-6 rounded-md')}>
        <Icon className={bare ? 'size-3.5' : 'size-4'} strokeWidth={2.25} />
      </span>
      {!bare && text}
    </span>
  );
}

/** The place of one model, by its name. */
export function useModelPlace(name: string | null | undefined, project?: string): Place | undefined {
  return useModels(project).data?.details?.find((item) => item.name === name);
}

/** The name of a model with the sign of its place. */
export function ModelName({ name, project, className }: { name: string; project?: string; className?: string }) {
  const place = useModelPlace(name, project);
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 align-middle">
      <ModelPlace bare place={place} />
      <Mono className={cn('min-w-0 break-all', className)}>{name}</Mono>
    </span>
  );
}

/** The options of a model list, in a group for each place. */
export function ModelOptions({ names, details }: { names: string[]; details: Place[] | undefined }) {
  const groups = new Map<string, string[]>();
  for (const name of names) {
    const label = sourceOf(details?.find((item) => item.name === name))?.text ?? '';
    groups.set(label, [...(groups.get(label) ?? []), name]);
  }
  const options = (list: string[]) =>
    list.map((name) => (
      <option key={name} value={name}>
        {name}
      </option>
    ));
  return [...groups].map(([label, list]) =>
    label ? (
      <optgroup key={label} label={label}>
        {options(list)}
      </optgroup>
    ) : (
      options(list)
    ),
  );
}
