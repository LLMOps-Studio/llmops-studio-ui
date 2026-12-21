import { TR } from './tr';

export type Language = 'en' | 'tr';

/**
 * The language of the UI. English text is the key; a language other than
 * English shows its entry for that text, or the English text when it has
 * none. The choice is in local storage; without one, the browser language.
 * A change reloads the page, so text made when a module loads changes too.
 */
export class I18n {
  static readonly KEY = 'evenbeam.lang';
  static readonly LANGUAGES: { code: Language; name: string }[] = [
    { code: 'en', name: 'English' },
    { code: 'tr', name: 'Türkçe' },
  ];
  private static readonly DICTIONARIES: Record<Language, Record<string, string> | null> = { en: null, tr: TR };
  static readonly language: Language = I18n.detect();

  /** Sets the lang attribute of the page, for screen readers and hyphens. */
  static mark(): void {
    document.documentElement.lang = I18n.language;
  }

  private static detect(): Language {
    try {
      const stored = window.localStorage.getItem(I18n.KEY);
      if (stored === 'en' || stored === 'tr') return stored;
    } catch {
      // No storage: use the browser language.
    }
    return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  }

  /** The text in the UI language; {0}, {1} ... take the values in order. */
  static translate(text: string, values: unknown[] = []): string {
    const dictionary = I18n.DICTIONARIES[I18n.language];
    let out = text;
    if (dictionary) {
      const core = text.trim();
      const found = dictionary[text] ?? dictionary[core];
      if (found !== undefined) out = dictionary[text] !== undefined ? found : text.slice(0, text.indexOf(core)) + found + text.slice(text.indexOf(core) + core.length);
    }
    return values.length ? out.replace(/\{(\d+)\}/g, (match, index: string) => (Number(index) < values.length ? String(values[Number(index)]) : match)) : out;
  }

  static change(language: Language): void {
    window.localStorage.setItem(I18n.KEY, language);
    window.location.reload();
  }
}

/** Short name of {@link I18n.translate}, for the pages. */
export function t(text: string, ...values: unknown[]): string {
  return I18n.translate(text, values);
}
