import { describe, expect, it } from 'vitest';
import { I18n, t } from '.';
import { TR } from './tr';

describe('i18n', () => {
  it('shows English with the values in order', () => {
    expect(I18n.language).toBe('en');
    expect(t('Edit {0}', 'Support')).toBe('Edit Support');
  });

  it('has Turkish text with the same placeholders', () => {
    for (const [english, turkish] of Object.entries(TR)) {
      const names = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]);
      for (const name of names(turkish)) expect(names(english)).toContain(name);
    }
    expect(TR['Fleet']).toBe('Genel bakış');
  });
});
