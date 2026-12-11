import type { EventDateRow } from './EventDatesField';
import type { EventFormValues } from './EventForm';

/**
 * The local draft of «Crear evento» (openspec events/publishing «Local
 * draft»): a single `localStorage` slot, so it survives closing the tab,
 * tagged with its schema version and the account that saved it. Images are
 * not part of it, nor the confirmation, which is ticked again on each
 * publish. Every storage access is guarded, so when storage is unavailable or
 * full only the draft is lost.
 */

export const EVENT_DRAFT_KEY = 'event-draft';
export const EVENT_DRAFT_VERSION = 1;

export type EventDraftValues = Omit<EventFormValues, 'confirmed'> & { organizationId?: string };

const TEXT_FIELDS = [
  'title',
  'description',
  'category',
  'facultyId',
  'audience',
  'modality',
  'place',
  'onlineUrl',
  'registrationUrl',
  'capacity',
  'priceNote',
] as const satisfies readonly (keyof EventDraftValues)[];

const COSTS: readonly EventDraftValues['cost'][] = ['', 'FREE', 'PAID'];

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isDateRow = (row: unknown): row is EventDateRow =>
  isRecord(row) &&
  typeof row.date === 'string' &&
  typeof row.startTime === 'string' &&
  typeof row.endTime === 'string';

/** The draft's fields of `source`, or null when it does not have their shape. */
function draftValues(source: unknown): EventDraftValues | null {
  if (!isRecord(source)) return null;
  const { cost, dates, organizationId, tags } = source;
  if (!TEXT_FIELDS.every((field) => typeof source[field] === 'string')) return null;
  const knownCost = COSTS.find((option) => option === cost);
  if (knownCost === undefined || !Array.isArray(dates) || dates.length === 0) return null;
  if (!dates.every(isDateRow)) return null;
  return {
    ...(Object.fromEntries(TEXT_FIELDS.map((field) => [field, source[field]])) as Pick<
      EventDraftValues,
      (typeof TEXT_FIELDS)[number]
    >),
    cost: knownCost,
    ...(typeof organizationId === 'string' && organizationId ? { organizationId } : {}),
    ...(Array.isArray(tags) && tags.every((tag) => typeof tag === 'string') ? { tags } : {}),
    dates: dates.map(({ date, startTime, endTime }) => ({ date, startTime, endTime })),
  };
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Saves the form's `values` as `ownerId`'s draft; false when storage refused it. */
export function saveEventDraft(
  ownerId: string,
  values: EventDraftValues & { confirmed?: boolean },
): boolean {
  const draft = { version: EVENT_DRAFT_VERSION, ownerId, values: draftValues(values) };
  try {
    const slot = storage();
    if (!slot || !draft.values) return false;
    slot.setItem(EVENT_DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearEventDraft(): void {
  try {
    storage()?.removeItem(EVENT_DRAFT_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/**
 * `ownerId`'s draft. A slot that is not a draft of this version, or belongs
 * to another account (a session that ended without signing out), is removed.
 */
export function readEventDraft(ownerId: string): EventDraftValues | null {
  try {
    const raw = storage()?.getItem(EVENT_DRAFT_KEY);
    if (!raw) return null;
    const draft = parse(raw);
    const values =
      isRecord(draft) && draft.version === EVENT_DRAFT_VERSION && draft.ownerId === ownerId
        ? draftValues(draft.values)
        : null;
    if (!values) clearEventDraft();
    return values;
  } catch {
    return null;
  }
}
