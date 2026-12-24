import { t } from '../i18n';

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));

/** The setting that tells two nodes of one type apart. */
export function nodeValue(type: string, config: Record<string, unknown>): string {
  const named = () => (config.name ? `${text(config.name)}${config.version ? `@${text(config.version)}` : ''}` : '');
  switch (type) {
    case 'dataset_loader':
      return named() || text(config.path).split('/').pop() || t('choose a dataset');
    case 'model_ref':
      return text(config.alias ?? config.model) || t('choose a model');
    case 'prompt_template':
      return named() || text(config.template) || t('choose a prompt');
    case 'generate':
      return Number(config.reruns ?? 1) > 1 ? t('asks {0} times', text(config.reruns)) : t('asks once');
    case 'gate': {
      const rates = Object.entries((config.rates as Record<string, number> | undefined) ?? {});
      return rates.length ? rates.map(([name, limit]) => `${name} ≥ ${limit}`).join(', ') : t('no limit yet');
    }
    default:
      return text(config.model ?? config.name);
  }
}
