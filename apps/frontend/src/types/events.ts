import type { PublicationTag } from '@/lib/publication-tags';
import type { PriorReviewReason, PublicationOutcome } from '@/lib/publication-outcome';

/** The tipos of an evento, in the order the form offers them (openspec events/publishing). */
export const EVENT_CATEGORIES = [
  'COMPETITION',
  'WORKSHOP',
  'TALK',
  'INSTITUTIONAL',
  'STUDENT_CENTER',
  'SPORTS_CULTURE',
  'GROUP_TUTORING',
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_AUDIENCES = ['FACULTY', 'UNIVERSITY', 'OPEN'] as const;
export type EventAudience = (typeof EVENT_AUDIENCES)[number];

export const EVENT_MODALITIES = ['IN_PERSON', 'VIRTUAL', 'HYBRID'] as const;
export type EventModality = (typeof EVENT_MODALITIES)[number];

/** A fecha as `POST /events` takes it: ISO 8601 with the Jujuy offset. */
export type EventDateInput = { startsAt: string; endsAt?: string };

/** The `payload` part of `POST /events` (the backend `CreateEventDto`). */
export type EventInput = {
  title: string;
  description: string;
  tags?: string[];
  category: EventCategory;
  facultyId: string;
  audience: EventAudience;
  modality: EventModality;
  place?: string;
  onlineUrl?: string;
  registrationUrl?: string;
  capacity?: number;
  isFree?: boolean;
  priceNote?: string;
  dates: EventDateInput[];
  confirmed: true;
};

/** What `POST /events` answers: the evento and whether it waits for revisión previa. */
export type EventPublication = PublicationOutcome & { event: { id: string } };

/** Why an evento waits for revisión previa; `RESUBMITTED` is a rejected one its author corrected. */
export type EventReviewReason = PriorReviewReason | 'RESUBMITTED';

/** What `PATCH /events/:id` answers: edited, or sent back to revisión previa. */
export type EventEdit = (
  { outcome: 'UPDATED'; reason: null } | { outcome: 'PENDING_REVIEW'; reason: EventReviewReason }
) & { event: { id: string } };

/** A fecha as the API stores it, in UTC. */
export type EventFecha = { id: string; startsAt: string; endsAt: string | null };

/** A flyer as the API stores it; position 0 is the cover. */
export type EventImageRecord = { position: number; path: string };

/** One upcoming fecha of a public evento, as `GET /events` lists it (the backend `toEntry`). */
export type EventEntry = {
  eventId: string;
  dateId: string;
  startsAt: string;
  endsAt: string | null;
  title: string;
  tags?: PublicationTag[];
  category: EventCategory;
  faculty: { id: string; name: string; shortName: string };
  /** The first flyer's stored path, or `null` for the generated cover. */
  cover: string | null;
  modality: EventModality;
  /** Always `null` for a Virtual evento. */
  place: string | null;
  interestCount: number;
  isFree: boolean;
  /** «Facultad cercana»: the viewer has a facultad and it is not this one. */
  nearby: boolean;
  backing?: EventBacking;
};

export type EventBacking = { id: string; name: string };
export type EventCreateInput = EventInput & { organizationId?: string };

/**
 * `GET /discovery/upcoming-events`: up to 3 entries for the Portada, of the
 * viewer's facultad (`faculty`, the first one) or of the whole universidad
 * when none is known (`faculty: null`).
 */
export type UpcomingEvents = {
  faculty: { id: string; name: string; shortName: string } | null;
  entries: EventEntry[];
};

/** A page of `GET /events`; `nextCursor` asks for the next one, with the same filters. */
export type EventListingPage = { items: EventEntry[]; nextCursor: string | null };

/**
 * `GET /events/month`: the fechas of a Jujuy month (`YYYY-MM`), past ones
 * included, grouped by the Jujuy day (`YYYY-MM-DD`) they start on. Only days
 * with fechas are listed, each with its fechas by start.
 */
export type EventMonth = {
  month: string;
  days: { date: string; entries: EventEntry[] }[];
  /** The month had more fechas than the API returns (the earliest 1000). */
  truncated: boolean;
};

/** `when` of the «Listing filters»: Esta semana or Fin de semana. */
export const EVENT_LISTING_WHEN = ['week', 'weekend'] as const;
export type EventListingWhen = (typeof EVENT_LISTING_WHEN)[number];

/** `time` of the «Listing filters»: Horario by the Jujuy start time. */
export const EVENT_LISTING_TIME = ['morning', 'afternoon', 'night'] as const;
export type EventListingTime = (typeof EVENT_LISTING_TIME)[number];

/** The signed author of an evento, as every signed contribution exposes it. */
export type EventOrganizer = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

/** The viewer's own marks on an evento; `null` in the ficha for a signed-out visitor. */
export type EventViewerState = { isAuthor: boolean; interested: boolean; saved: boolean };

/** `GET /events/:id`: the ficha (the backend `EventFichaService.ficha`). */
export type EventFicha = {
  id: string;
  title: string;
  category: EventCategory;
  isFree: boolean;
  priceNote: string | null;
  faculty: { id: string; name: string; shortName: string; universityName: string };
  description: string;
  tags?: PublicationTag[];
  organizer: EventOrganizer;
  backing?: EventBacking & { eventCount: number; followerCount: number; following: boolean };
  modality: EventModality;
  /** Always `null` for a Virtual evento. */
  place: string | null;
  onlineUrl: string | null;
  registrationUrl: string | null;
  capacity: number | null;
  interestCount: number;
  /** Every flyer by position; the first is the cover. */
  images: EventImageRecord[];
  /** «Esta fecha»: the one asked for in `date`, or the next upcoming one; `null` once past. */
  selectedDate: EventFecha | null;
  /** «Otras fechas»: the other upcoming fechas, by start. */
  otherDates: EventFecha[];
  /** «Ya pasó»: no fecha is upcoming. */
  isPast: boolean;
  /** The last fecha of a past evento, else `null`. */
  lastDate: EventFecha | null;
  viewer: EventViewerState | null;
  organizerFollowUnavailable?: true;
  /** Only for the author: the publication status and the revisión previa code. */
  status?: EditableEvent['status'];
  reviewReason?: EventReviewReason | null;
};

/** What `PUT` and `DELETE /events/:id/interest` answer: the mark and the new count. */
export type EventInterestState = { interested: boolean; interestCount: number };

/** What `PUT` and `DELETE /events/:id/save` answer. */
export type EventSaveState = { saved: boolean };

/** `GET /events/:id/edit`: what the author's edit form starts from. */
export type EditableEvent = {
  id: string;
  title: string;
  description: string;
  tags?: PublicationTag[];
  category: EventCategory;
  facultyId: string;
  audience: EventAudience;
  modality: EventModality;
  place: string | null;
  onlineUrl: string | null;
  registrationUrl: string | null;
  capacity: number | null;
  isFree: boolean;
  priceNote: string | null;
  /** Every fecha, the ones that already started too, by start. */
  dates: EventFecha[];
  images: EventImageRecord[];
  status: 'PUBLISHED' | 'PENDING_REVIEW' | 'REJECTED' | 'HIDDEN' | 'REMOVED';
  reviewReason: EventReviewReason | null;
};
