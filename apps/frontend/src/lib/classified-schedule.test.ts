import { describe, expect, it } from 'vitest';

import { composeSchedule, parseSchedule } from './classified-schedule';

describe('classified schedule', () => {
  it('composes days, times and a detail into the schedule text', () => {
    expect(composeSchedule({ days: ['Vie', 'Lun', 'Mié'], times: ['Tarde'], detail: '' })).toBe(
      'Lun, Mié y Vie · Tarde',
    );
    expect(
      composeSchedule({ days: ['Sáb'], times: ['Noche', 'Mañana'], detail: 'después de las 18' }),
    ).toBe('Sáb · Mañana y Noche · después de las 18');
    expect(composeSchedule({ days: [], times: [], detail: '  ' })).toBe('');
  });

  it('parses a composed schedule back into its blocks', () => {
    expect(parseSchedule('Lun, Mié y Vie · Tarde')).toEqual({
      days: ['Lun', 'Mié', 'Vie'],
      times: ['Tarde'],
      detail: '',
    });
    expect(parseSchedule('Sáb · Mañana y Noche · después de las 18')).toEqual({
      days: ['Sáb'],
      times: ['Mañana', 'Noche'],
      detail: 'después de las 18',
    });
  });

  it('keeps an existing free-text schedule whole as the detail', () => {
    for (const text of ['Martes', 'Tardes, lunes y miércoles', 'Lun a Vie de 18 a 20']) {
      expect(parseSchedule(text)).toEqual({ days: [], times: [], detail: text });
      expect(composeSchedule(parseSchedule(text))).toBe(text);
    }
    expect(parseSchedule(null)).toEqual({ days: [], times: [], detail: '' });
  });
});
