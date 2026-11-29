import type { PublicationOutcome } from '@/lib/publication-outcome';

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
