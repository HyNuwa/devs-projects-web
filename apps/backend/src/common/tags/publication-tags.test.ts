import { describe, expect, it } from 'vitest';
import { normalizeTags, tagFilterKey } from './publication-tags';

describe('publication tags', () => {
  it('keeps the first accented display while matching folded keys', () => {
    expect(normalizeTags([' #LÍMITES  ', 'limites', '#Cálculo   II'])).toEqual([
      { label: 'límites', key: 'limites', position: 0 },
      { label: 'cálculo-ii', key: 'calculo-ii', position: 1 },
    ]);
    expect(tagFilterKey('#LÍMITES')).toBe('limites');
    expect(normalizeTags()).toEqual([]);
  });

  it.each([
    null,
    'valor',
    ['x'],
    ['x'.repeat(31)],
    ['@@hola'],
    ['##hola'],
    ['hola_2'],
    ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'],
  ])('rejects invalid input %j with a Spanish error', (value) =>
    expect(() => normalizeTags(value)).toThrow(/Ingresá/),
  );
});
