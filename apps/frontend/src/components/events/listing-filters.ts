import { readTag } from '@/lib/publication-tags';
import {
  EVENT_CATEGORIES,
  EVENT_LISTING_TIME,
  EVENT_LISTING_WHEN,
  type EventCategory,
  type EventListingTime,
  type EventListingWhen,
} from '@/types/events';

/**
 * The «Listing filters» and the «Me interesan» tab (openspec events/discovery),
 * kept in the URL under the API's own query names so they are forwarded as
 * they are.
 */
export type ListingFilters = {
  when: EventListingWhen | null;
  /** In the order they were chosen. */
  categories: EventCategory[];
  time: EventListingTime | null;
  free: boolean;
  mine: boolean;
  saved: boolean;
  interested: boolean;
  followed?: boolean;
  tag?: string;
};

export const NO_LISTING_FILTERS: ListingFilters = {
  when: null,
  categories: [],
  time: null,
  free: false,
  mine: false,
  saved: false,
  interested: false,
};

const BOOLEAN_FILTERS = ['free', 'mine', 'saved', 'interested', 'followed'] as const;

const isOneOf = <T extends string>(values: readonly T[], value: string | null): value is T =>
  value !== null && (values as readonly string[]).includes(value);

/** The filters of a URL; values the API would refuse are dropped. */
export function readListingFilters(
  params: Pick<URLSearchParams, 'get' | 'getAll'>,
): ListingFilters {
  const when = params.get('when');
  const time = params.get('time');
  const tag = readTag(params.get('tag'))?.key;
  return {
    when: isOneOf(EVENT_LISTING_WHEN, when) ? when : null,
    categories: [...new Set(params.getAll('category'))].filter((category) =>
      isOneOf(EVENT_CATEGORIES, category),
    ),
    time: isOneOf(EVENT_LISTING_TIME, time) ? time : null,
    free: params.get('free') === 'true',
    mine: params.get('mine') === 'true',
    saved: params.get('saved') === 'true',
    interested: params.get('interested') === 'true',
    ...(params.get('followed') === 'true' ? { followed: true } : {}),
    ...(tag ? { tag } : {}),
  };
}

/** The filters as the URL and `GET /events` take them, always in the same order. */
export function listingSearch(filters: ListingFilters) {
  const params = new URLSearchParams();
  if (filters.when) params.set('when', filters.when);
  for (const category of filters.categories) params.append('category', category);
  if (filters.time) params.set('time', filters.time);
  if (filters.tag) params.set('tag', filters.tag);
  for (const key of BOOLEAN_FILTERS) if (filters[key]) params.set(key, 'true');
  return params;
}

export function listingHref(filters: ListingFilters) {
  const search = listingSearch(filters).toString();
  return search ? `/eventos?${search}` : '/eventos';
}

/**
 * `/eventos/calendario` with the filters, after the month (`YYYY-MM`) when one
 * is chosen; without it the calendar opens on the current month.
 */
export function calendarHref(filters: ListingFilters, month: string | null = null) {
  const params = new URLSearchParams(month ? { month } : {});
  for (const [key, value] of listingSearch(filters)) params.append(key, value);
  const search = params.toString();
  return search ? `/eventos/calendario?${search}` : '/eventos/calendario';
}

export const hasListingFilters = (filters: ListingFilters) =>
  listingSearch(filters).toString() !== '';
