import { jujuyEntryLabel } from '@/lib/events-client';
import type { DiscoveryEventSuggestion } from '@/types/discovery';

import { eventCategoryStyles } from './event-labels';

/** The ficha of a search result with its next fecha selected. */
export function eventSuggestionHref(event: DiscoveryEventSuggestion) {
  return `/eventos/${encodeURIComponent(event.id)}?date=${encodeURIComponent(event.nextDate.id)}`;
}

/** «Competencia · SÁB 5 DIC · 17:30»: the tipo and the next fecha on the Jujuy clock. */
export function eventSuggestionDetail(event: DiscoveryEventSuggestion) {
  return `${eventCategoryStyles[event.category].label} · ${jujuyEntryLabel(event.nextDate.startsAt)}`;
}
