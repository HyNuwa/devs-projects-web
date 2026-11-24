import { describe, expect, it } from 'vitest';

import {
  horarioOf,
  isUpcomingFecha,
  jujuyDayKey,
  jujuyMonth,
  jujuyMonthRange,
  monthKey,
  normalizeEventTitle,
  thisWeekRange,
  URL_SHORTENER_HOSTS,
  usesUrlShortener,
  weekendRange,
} from './event-rules';

// America/Argentina/Jujuy is UTC-3 all year: 00:00 there is 03:00Z.
const at = (iso: string) => new Date(iso);

describe('normalizeEventTitle', () => {
  it('treats titles that differ only in case and spacing as the same', () => {
    expect(normalizeEventTitle('Taller de Git')).toBe('taller de git');
    expect(normalizeEventTitle('taller de  git')).toBe('taller de git');
  });

  it('drops accents', () => {
    expect(normalizeEventTitle('Jornada de Programación Competitiva')).toBe(
      'jornada de programacion competitiva',
    );
    expect(normalizeEventTitle('ÚLTIMA CHARLA DEL AÑO')).toBe(
      normalizeEventTitle('ultima charla del ano'),
    );
  });

  it('trims and collapses tabs, newlines and repeated spaces', () => {
    expect(normalizeEventTitle('  Charla\t de \n  Robótica  ')).toBe(
      'charla de robotica',
    );
  });
});

describe('isUpcomingFecha', () => {
  const now = at('2026-11-25T15:00:00Z');

  it('keeps a fecha without an end until 3 hours after its start', () => {
    expect(
      isUpcomingFecha(
        { startsAt: at('2026-11-25T12:00:01Z'), endsAt: null },
        now,
      ),
    ).toBe(true);
    expect(
      isUpcomingFecha(
        { startsAt: at('2026-11-25T12:00:00Z'), endsAt: null },
        now,
      ),
    ).toBe(false);
  });

  it('keeps a fecha with an end until it ends, however long ago it started', () => {
    expect(
      isUpcomingFecha(
        {
          startsAt: at('2026-11-25T08:00:00Z'),
          endsAt: at('2026-11-25T15:01:00Z'),
        },
        now,
      ),
    ).toBe(true);
  });

  it('drops a fecha once its end passed, even within 3 hours of its start', () => {
    expect(
      isUpcomingFecha(
        {
          startsAt: at('2026-11-25T14:00:00Z'),
          endsAt: at('2026-11-25T15:00:00Z'),
        },
        now,
      ),
    ).toBe(false);
  });

  it('keeps a fecha that has not started', () => {
    expect(
      isUpcomingFecha(
        { startsAt: at('2026-12-01T20:00:00Z'), endsAt: null },
        now,
      ),
    ).toBe(true);
  });
});

describe('horarioOf', () => {
  it.each([
    ['12:59', '2026-11-25T15:59:00Z', 'MORNING'],
    ['13:00', '2026-11-25T16:00:00Z', 'AFTERNOON'],
    ['18:59', '2026-11-25T21:59:00Z', 'AFTERNOON'],
    ['19:00', '2026-11-25T22:00:00Z', 'NIGHT'],
  ] as const)('puts a start at %s in Jujuy in %s', (_local, iso, horario) => {
    expect(horarioOf(at(iso))).toBe(horario);
  });

  it('uses the Jujuy clock, not UTC, around midnight', () => {
    // 23:30 in Jujuy is 02:30Z the next day.
    expect(horarioOf(at('2026-11-26T02:30:00Z'))).toBe('NIGHT');
    // 00:30 in Jujuy is 03:30Z.
    expect(horarioOf(at('2026-11-26T03:30:00Z'))).toBe('MORNING');
  });
});

describe('thisWeekRange (Esta semana: today through Sunday)', () => {
  it('runs from the start of today to the end of Sunday on Wednesday at 23:59', () => {
    // Wed 25 Nov 2026, 23:59 in Jujuy.
    expect(thisWeekRange(at('2026-11-26T02:59:00Z'))).toEqual({
      from: at('2026-11-25T03:00:00Z'),
      to: at('2026-11-30T03:00:00Z'),
    });
  });

  it('starts the next day once midnight passes in Jujuy', () => {
    // Thu 26 Nov 2026, 00:00 in Jujuy.
    expect(thisWeekRange(at('2026-11-26T03:00:00Z'))).toEqual({
      from: at('2026-11-26T03:00:00Z'),
      to: at('2026-11-30T03:00:00Z'),
    });
  });

  it('is only Sunday on Sunday at 23:59, although UTC is already Monday', () => {
    // Sun 29 Nov 2026, 23:59 in Jujuy.
    expect(thisWeekRange(at('2026-11-30T02:59:00Z'))).toEqual({
      from: at('2026-11-29T03:00:00Z'),
      to: at('2026-11-30T03:00:00Z'),
    });
  });

  it('is the whole new week on Monday at 00:00', () => {
    // Mon 30 Nov 2026, 00:00 in Jujuy.
    expect(thisWeekRange(at('2026-11-30T03:00:00Z'))).toEqual({
      from: at('2026-11-30T03:00:00Z'),
      to: at('2026-12-07T03:00:00Z'),
    });
  });
});

describe('weekendRange (Fin de semana: the coming or current Saturday and Sunday)', () => {
  const weekend = {
    from: at('2026-11-28T03:00:00Z'),
    to: at('2026-11-30T03:00:00Z'),
  };

  it('is Saturday 00:00 to Monday 00:00 in Jujuy on a Wednesday', () => {
    // Wed 25 Nov 2026, 12:00 in Jujuy.
    expect(weekendRange(at('2026-11-25T15:00:00Z'))).toEqual(weekend);
  });

  it('is the same weekend from Monday at 00:00', () => {
    // Mon 23 Nov 2026, 00:00 in Jujuy.
    expect(weekendRange(at('2026-11-23T03:00:00Z'))).toEqual(weekend);
  });

  it('is still the coming weekend on Friday at 23:59, although UTC is already Saturday', () => {
    // Fri 27 Nov 2026, 23:59 in Jujuy.
    expect(weekendRange(at('2026-11-28T02:59:00Z'))).toEqual(weekend);
  });

  it('is the current weekend on Saturday at 00:00 in Jujuy', () => {
    // Sat 28 Nov 2026, 00:00 in Jujuy.
    expect(weekendRange(at('2026-11-28T03:00:00Z'))).toEqual(weekend);
  });

  it('is the current weekend on Saturday at 23:59 in Jujuy', () => {
    // Sat 28 Nov 2026, 23:59 in Jujuy.
    expect(weekendRange(at('2026-11-29T02:59:00Z'))).toEqual(weekend);
  });

  it('is only Sunday from Sunday at 00:00 in Jujuy', () => {
    // Sun 29 Nov 2026, 00:00 in Jujuy.
    expect(weekendRange(at('2026-11-29T03:00:00Z'))).toEqual({
      from: at('2026-11-29T03:00:00Z'),
      to: at('2026-11-30T03:00:00Z'),
    });
  });

  it('is only Sunday on Sunday at 23:59, although UTC is already Monday', () => {
    // Sun 29 Nov 2026, 23:59 in Jujuy.
    expect(weekendRange(at('2026-11-30T02:59:00Z'))).toEqual({
      from: at('2026-11-29T03:00:00Z'),
      to: at('2026-11-30T03:00:00Z'),
    });
  });

  it('is the next weekend once Monday starts in Jujuy', () => {
    // Mon 30 Nov 2026, 00:00 in Jujuy.
    expect(weekendRange(at('2026-11-30T03:00:00Z'))).toEqual({
      from: at('2026-12-05T03:00:00Z'),
      to: at('2026-12-07T03:00:00Z'),
    });
  });
});

describe('Jujuy calendar months (the month calendar)', () => {
  it('takes the month from the Jujuy clock, not the UTC one', () => {
    // Mon 30 Nov 2026, 23:30 in Jujuy, already 1 Dec in UTC.
    expect(jujuyMonth(at('2026-12-01T02:30:00Z'))).toEqual({
      year: 2026,
      month: 11,
    });
    expect(jujuyMonth(at('2026-12-01T03:00:00Z'))).toEqual({
      year: 2026,
      month: 12,
    });
  });

  it('runs from the 1st at 00:00 to the 1st of the next month at 00:00 in Jujuy', () => {
    expect(jujuyMonthRange({ year: 2026, month: 2 })).toEqual({
      from: at('2026-02-01T03:00:00Z'),
      to: at('2026-03-01T03:00:00Z'),
    });
    expect(jujuyMonthRange({ year: 2026, month: 12 })).toEqual({
      from: at('2026-12-01T03:00:00Z'),
      to: at('2027-01-01T03:00:00Z'),
    });
  });

  it('names the month and the Jujuy day of an instant', () => {
    expect(monthKey({ year: 2026, month: 3 })).toBe('2026-03');
    // Thu 31 Dec 2026, 23:30 in Jujuy, already 2027 in UTC.
    expect(jujuyDayKey(at('2027-01-01T02:30:00Z'))).toBe('2026-12-31');
    expect(jujuyDayKey(at('2027-01-01T03:30:00Z'))).toBe('2027-01-01');
  });
});

describe('usesUrlShortener', () => {
  it.each(URL_SHORTENER_HOSTS.map((host) => [host]))('matches %s', (host) => {
    expect(usesUrlShortener(`https://${host}/abc`)).toBe(true);
  });

  it('matches the hostname in any case', () => {
    expect(usesUrlShortener('https://BIT.LY/abc')).toBe(true);
  });

  it.each(['https://www.bit.ly/abc', 'https://m.bit.ly/abc'])(
    'matches the subdomain in %s',
    (url) => {
      expect(usesUrlShortener(url)).toBe(true);
    },
  );

  it.each([
    'https://bit.ly.example.com/abc',
    'https://notbit.ly/abc',
    'https://example.com/bit.ly/abc',
    'https://forms.example.com/x',
  ])('does not match %s', (url) => {
    expect(usesUrlShortener(url)).toBe(false);
  });

  it('does not match a value that is not a URL', () => {
    expect(usesUrlShortener('bit.ly/abc')).toBe(false);
  });

  it('holds the design list of shorteners', () => {
    expect([...URL_SHORTENER_HOSTS].sort()).toEqual(
      [
        'bit.ly',
        'tinyurl.com',
        'cutt.ly',
        'goo.gl',
        't.co',
        'is.gd',
        'ow.ly',
        'rb.gy',
        'shorturl.at',
      ].sort(),
    );
  });
});
