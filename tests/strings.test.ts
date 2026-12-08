import { describe, expect, it } from 'vitest';
import { strings, t } from '../src/i18n/strings';

describe('strings', () => {
  it('de_and_en_have_identical_keys', () => {
    expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.de).sort());
    for (const lang of ['de', 'en'] as const) {
      for (const [key, value] of Object.entries(strings[lang])) {
        expect(value.trim(), `${lang}.${key}`).not.toBe('');
      }
    }
  });

  it('alt_title_does_not_add_a_question_mark', () => {
    expect(t('en', 'thinkAltTitle', { label: 'Cinema?' })).toBe('Cinema?');
  });

  it('no_typographic_punctuation', () => {
    const forbidden = /[–—…“”„✓✕·€]/u;
    for (const lang of ['de', 'en'] as const) {
      for (const [key, value] of Object.entries(strings[lang])) {
        expect(forbidden.test(value), `${lang}.${key}: ${value}`).toBe(false);
      }
    }
  });

  it('t_replaces_vars', () => {
    const text = t('de', 'thinkCounterTitle', { day: 'Samstag', time: '13:00' });
    expect(text).toBe('Lieber Samstag, 13:00?');
    expect(text).not.toContain('{');
  });
});
