import { t } from '../i18n';
/** The tag of a node category on the canvas: a word and a colour (canvas: Studio). */
export function nodeTag(category: string): { label: string; colour: string } {
  switch (category) {
    case 'source':
      return { label: t('Data'), colour: '#60a5fa' };
    case 'generate':
      return { label: t('Model'), colour: '#a78bfa' };
    case 'labs':
      return { label: t('Lab'), colour: '#f59e0b' };
    case 'check':
    case 'stats':
    case 'decide':
      return { label: category === 'check' ? t('Check') : category === 'stats' ? t('Stats') : t('Decide'), colour: 'var(--eb-pass-bar)' };
    default:
      return { label: category.charAt(0).toUpperCase() + category.slice(1), colour: 'var(--eb-text-muted)' };
  }
}
