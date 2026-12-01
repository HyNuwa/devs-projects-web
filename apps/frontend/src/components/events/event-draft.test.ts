import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearEventDraft,
  EVENT_DRAFT_KEY,
  EVENT_DRAFT_VERSION,
  readEventDraft,
  saveEventDraft,
} from './event-draft';

const values = {
  title: 'Taller de Git',
  description: 'Un taller práctico para aprender ramas, merges y pull requests con Git.',
  category: 'WORKSHOP',
  facultyId: 'faculty-fi',
  audience: 'UNIVERSITY',
  modality: 'HYBRID',
  place: 'Aula 15',
  onlineUrl: 'https://meet.example.com/git',
  registrationUrl: 'https://forms.example.com/git',
  capacity: '40',
  cost: 'PAID' as const,
  priceNote: '$500 la entrada',
  dates: [
    { date: '2026-12-07', startTime: '17:30', endTime: '20:30' },
    { date: '2026-12-14', startTime: '10:00', endTime: '' },
  ],
};

const stored = () => JSON.parse(localStorage.getItem(EVENT_DRAFT_KEY) ?? 'null') as unknown;

describe('event draft', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('keeps every field but the confirmation in the «event-draft» slot, with its owner', () => {
    expect(saveEventDraft('author-1', { ...values, confirmed: true })).toBe(true);

    expect(stored()).toEqual({ version: EVENT_DRAFT_VERSION, ownerId: 'author-1', values });
    expect(readEventDraft('author-1')).toEqual(values);

    saveEventDraft('author-1', { ...values, title: 'Taller de Git avanzado' });
    expect(readEventDraft('author-1')?.title).toBe('Taller de Git avanzado');

    clearEventDraft();
    expect(readEventDraft('author-1')).toBeNull();
    expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
  });

  it('ignores and removes the draft of another account', () => {
    saveEventDraft('author-1', values);

    expect(readEventDraft('author-2')).toBeNull();
    expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
  });

  it.each([
    ['is not JSON', '{not json'],
    ['has another version', JSON.stringify({ version: 99, ownerId: 'author-1', values })],
    [
      'holds values of another shape',
      JSON.stringify({
        version: EVENT_DRAFT_VERSION,
        ownerId: 'author-1',
        values: { ...values, dates: 'mañana' },
      }),
    ],
    [
      'has an unknown costo',
      JSON.stringify({
        version: EVENT_DRAFT_VERSION,
        ownerId: 'author-1',
        values: { ...values, cost: 'MAYBE' },
      }),
    ],
  ])('ignores and removes a slot that %s', (_, raw) => {
    localStorage.setItem(EVENT_DRAFT_KEY, raw);

    expect(readEventDraft('author-1')).toBeNull();
    expect(localStorage.getItem(EVENT_DRAFT_KEY)).toBeNull();
  });

  it('only loses the draft when storage is unavailable or full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(saveEventDraft('author-1', values)).toBe(false);
    expect(readEventDraft('author-1')).toBeNull();
    expect(() => clearEventDraft()).not.toThrow();
  });
});
