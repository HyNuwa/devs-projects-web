import { describe, expect, it } from 'vitest';

import { eventPriorReviewReason } from './rules';

const clean = { removedEvents: 0, usesShortener: false };

describe('eventPriorReviewReason', () => {
  it('publishes an evento when no condition applies', () => {
    expect(eventPriorReviewReason(null, clean)).toBeNull();
  });

  it('publishes for an author with a single evento retirado', () => {
    expect(
      eventPriorReviewReason(null, { ...clean, removedEvents: 1 }),
    ).toBeNull();
  });

  it.each([
    [
      '2 eventos retirados',
      { ...clean, removedEvents: 2 },
      'REPEATED_EVENT_REMOVALS',
    ],
    ['a shortened link', { ...clean, usesShortener: true }, 'URL_SHORTENER'],
  ] as const)('holds an evento for %s', (_case, evento, reason) => {
    expect(eventPriorReviewReason(null, evento)).toBe(reason);
  });

  it('names the shared reason before the evento ones', () => {
    expect(
      eventPriorReviewReason('UNVERIFIED_EMAIL', {
        removedEvents: 3,
        usesShortener: true,
      }),
    ).toBe('UNVERIFIED_EMAIL');
  });

  it('names the eventos retirados before the shortened link', () => {
    expect(
      eventPriorReviewReason(null, { removedEvents: 2, usesShortener: true }),
    ).toBe('REPEATED_EVENT_REMOVALS');
  });
});
