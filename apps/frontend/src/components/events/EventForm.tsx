'use client';

import { TagField } from '@/components/tags/PublicationTags';
import { TAG_LIMIT } from '@/lib/publication-tags';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Eye, LoaderCircle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { type ComponentProps, useEffect, useMemo, useState } from 'react';
import { Controller, type FieldErrors, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { ChoiceLabel } from '@/components/community/CommunityFormPrimitives';
import {
  FormField as SharedFormField,
  FormSection as SharedFormSection,
} from '@/components/experiences/forms/FormSection';
import { RestrictionNotice } from '@/components/moderation/RestrictionNotice';
import { Button, Input, Select } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { useAccountRestriction } from '@/hooks/useAccountRestriction';
import { EVENT_TIME_ZONE, jujuyDateParts, jujuyInstant } from '@/lib/events-client';
import type { FacultyOption } from '@/lib/use-faculty-options';
import {
  EVENT_AUDIENCES,
  EVENT_CATEGORIES,
  EVENT_MODALITIES,
  type EventAudience,
  type EventCategory,
  type EventInput,
  type EventModality,
} from '@/types/events';

import { EventCover } from './EventCover';
import {
  EMPTY_EVENT_DATE,
  endDayOf as rowEndDay,
  type EventDateRow,
  EventDatesField,
  MAX_EVENT_DATES,
} from './EventDatesField';
import { type EventImage, EventImagesField, type StoredEventImage } from './EventImagesField';
import { eventAudienceLabels, eventCategoryStyles, eventModalityLabels } from './event-labels';

const MAX_TITLE = 120;
const MAX_DESCRIPTION = 2000;
const MAX_PLACE = 200;
const MAX_LINK = 500;
const MAX_PRICE_NOTE = 80;
/** The largest cupo the API stores (its integer column). */
const MAX_CAPACITY = 2147483647;
const CONFIRMATION =
  'Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.';

/** Keep event metadata readable without changing the shared experience forms. */
function FormSection({ className, ...props }: ComponentProps<typeof SharedFormSection>) {
  return (
    <SharedFormSection
      {...props}
      className={cn('[&>div>span]:text-sm [&>div>h2>span]:text-sm', className)}
    />
  );
}

function FormField({ className, ...props }: ComponentProps<typeof SharedFormField>) {
  return <SharedFormField {...props} className={cn('[&_span]:text-sm [&_p]:text-sm', className)} />;
}

const oneOf = (values: readonly string[], message: string) =>
  z.string().refine((value) => values.includes(value), message);

function isHttpsLink(value: string) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && url.hostname.includes('.');
}

const linkSchema = z
  .string()
  .trim()
  .max(MAX_LINK, `El link puede tener hasta ${MAX_LINK} caracteres.`)
  .refine(
    (value) => value === '' || isHttpsLink(value),
    'Los links tienen que empezar con https://.',
  );

const instant = (date: string, time: string) => new Date(jujuyInstant(date, time)).getTime();

/** A row's end as the API takes it: on the next day when it is earlier than the start. */
const endInstantOf = (row: EventDateRow) => jujuyInstant(rowEndDay(row), row.endTime);

const DATE_FIELDS = ['date', 'startTime', 'endTime'] as const;

/** The id of the first fecha input with an error, in the order the form shows them. */
function firstInvalidFechaId(errors: FieldErrors<EventFormValues>['dates']) {
  const rows = Array.isArray(errors) ? errors : [];
  for (const [index, row] of rows.entries()) {
    const key = DATE_FIELDS.find((field) => row?.[field]);
    if (key) return `dates-${index}-${key}`;
  }
  return null;
}

/** A fecha the evento already has, as the API stores it. */
export type StoredFecha = { startsAt: string; endsAt: string | null };

const NO_STORED_FECHAS: readonly StoredFecha[] = [];

/**
 * A stored fecha as the form holds it, on the Jujuy clock. An end on the next
 * day reads back as an end earlier than the start.
 */
export function toEventDateRow({ startsAt, endsAt }: StoredFecha): EventDateRow {
  const start = jujuyDateParts(startsAt);
  return {
    date: start.date,
    startTime: start.time,
    endTime: endsAt ? jujuyDateParts(endsAt).time : '',
  };
}

/** The stored fecha a row still holds unchanged, if any. */
function storedFechaOf(row: EventDateRow, stored: readonly StoredFecha[]) {
  return stored.find((fecha) => {
    const kept = toEventDateRow(fecha);
    return (
      kept.date === row.date && kept.startTime === row.startTime && kept.endTime === row.endTime
    );
  });
}

/**
 * Each fecha starts in the future, less than a year away, and ends after it
 * starts (an end earlier than the start is on the next day, an equal one is
 * refused); a stored fecha that already started when the form is sent may stay
 * as it was (openspec events/publishing «Editing an evento»). A stored fecha
 * left untouched is checked on its stored instants, since its end may be days later.
 */
const datesSchemaFor = (stored: readonly StoredFecha[]) =>
  z
    .array(z.object({ date: z.string(), startTime: z.string(), endTime: z.string() }))
    .min(1, 'Cargá al menos una fecha.')
    .max(MAX_EVENT_DATES, `Podés cargar hasta ${MAX_EVENT_DATES} fechas.`)
    .superRefine((rows, context) => {
      const now = Date.now();
      const yearAway = new Date(now);
      yearAway.setUTCFullYear(yearAway.getUTCFullYear() + 1);
      rows.forEach((row, index) => {
        const number = index + 1;
        const issue = (field: 'date' | 'startTime' | 'endTime', message: string) =>
          context.addIssue({ code: 'custom', message, path: [index, field] });
        if (!row.date) issue('date', `Elegí el día de la fecha ${number}.`);
        if (!row.startTime) issue('startTime', `Indicá a qué hora empieza la fecha ${number}.`);
        if (!row.date || !row.startTime) return;
        const kept = storedFechaOf(row, stored);
        const start = kept ? new Date(kept.startsAt).getTime() : instant(row.date, row.startTime);
        const end = kept ? kept.endsAt : row.endTime && endInstantOf(row);
        if (Number.isNaN(start) || (kept && start <= now)) return;
        if (start <= now) issue('date', `La fecha ${number} tiene que empezar en el futuro.`);
        else if (start >= yearAway.getTime()) {
          issue('date', `La fecha ${number} tiene que empezar dentro del próximo año.`);
        }
        if (end && new Date(end).getTime() <= start) {
          issue('endTime', `La fecha ${number} tiene que terminar después de empezar.`);
        }
      });
    });

/** The limits of the backend `CreateEventDto`, with the author-facing messages. */
const eventSchemaFor = (stored: readonly StoredFecha[]) =>
  z
    .object({
      title: z
        .string()
        .trim()
        .min(5, 'Escribí un nombre de al menos 5 caracteres.')
        .max(MAX_TITLE, `El nombre puede tener hasta ${MAX_TITLE} caracteres.`),
      description: z
        .string()
        .trim()
        .min(20, 'Escribí una descripción de al menos 20 caracteres.')
        .max(MAX_DESCRIPTION, `La descripción puede tener hasta ${MAX_DESCRIPTION} caracteres.`),
      tags: z.array(z.string()).max(TAG_LIMIT).optional(),
      category: oneOf(EVENT_CATEGORIES, 'Elegí el tipo de evento.'),
      facultyId: z.string().min(1, 'Elegí la facultad.'),
      audience: oneOf(EVENT_AUDIENCES, 'Elegí para quiénes es.'),
      modality: oneOf(EVENT_MODALITIES, 'Elegí la modalidad.'),
      place: z
        .string()
        .trim()
        .max(MAX_PLACE, `El aula o espacio puede tener hasta ${MAX_PLACE} caracteres.`),
      onlineUrl: linkSchema,
      registrationUrl: linkSchema,
      capacity: z
        .string()
        .trim()
        .refine(
          (value) =>
            value === '' ||
            (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_CAPACITY),
          `El cupo tiene que ser un número entero de 1 a ${MAX_CAPACITY}.`,
        ),
      cost: z.enum(['', 'FREE', 'PAID']),
      priceNote: z
        .string()
        .trim()
        .max(MAX_PRICE_NOTE, `El precio puede tener hasta ${MAX_PRICE_NOTE} caracteres.`),
      dates: datesSchemaFor(stored),
      confirmed: z
        .boolean()
        .refine(
          (value) => value,
          'Confirmá que es un evento real y relacionado con la vida universitaria.',
        ),
    })
    .refine((values) => values.modality === 'VIRTUAL' || values.place.trim() !== '', {
      message: 'Indicá el aula o espacio, salvo que el evento sea virtual.',
      path: ['place'],
      // Shown with the other missing fields, not only once they are fixed.
      when: () => true,
    })
    .refine((values) => values.cost !== 'PAID' || values.priceNote.trim() !== '', {
      message: 'Indicá el costo o elegí Gratis.',
      path: ['priceNote'],
      when: () => true,
    });

type EventSchema = ReturnType<typeof eventSchemaFor>;
export type EventFormValues = z.input<EventSchema>;
type EventFormOutput = z.output<EventSchema>;

export const EMPTY_EVENT_VALUES: EventFormValues = {
  title: '',
  description: '',
  category: '',
  facultyId: '',
  audience: '',
  modality: '',
  place: '',
  onlineUrl: '',
  registrationUrl: '',
  capacity: '',
  cost: '',
  priceNote: '',
  dates: [EMPTY_EVENT_DATE],
  confirmed: false,
};

/**
 * The `payload` of `POST /events`: empty optional fields are left out, and a
 * stored fecha kept as it was goes back with the instants the API has.
 */
function toEventInput(values: EventFormOutput, stored: readonly StoredFecha[]): EventInput {
  const modality = values.modality as EventModality;
  const optional = <T,>(include: boolean, value: T) => (include ? value : undefined);
  const input: EventInput = {
    title: values.title,
    description: values.description,
    ...(values.tags !== undefined ? { tags: values.tags } : {}),
    category: values.category as EventCategory,
    facultyId: values.facultyId,
    audience: values.audience as EventAudience,
    modality,
    place: optional(modality !== 'VIRTUAL', values.place),
    onlineUrl: optional(modality !== 'IN_PERSON' && values.onlineUrl !== '', values.onlineUrl),
    registrationUrl: optional(values.registrationUrl !== '', values.registrationUrl),
    capacity: optional(values.capacity !== '', Number(values.capacity)),
    isFree: optional(values.cost !== '', values.cost === 'FREE'),
    priceNote: optional(values.cost === 'PAID' && values.priceNote !== '', values.priceNote),
    dates: values.dates.map((row) => {
      const kept = storedFechaOf(row, stored);
      if (kept) return { startsAt: kept.startsAt, ...(kept.endsAt ? { endsAt: kept.endsAt } : {}) };
      const { date, startTime, endTime } = row;
      return {
        startsAt: jujuyInstant(date, startTime),
        ...(endTime ? { endsAt: endInstantOf(row) } : {}),
      };
    }),
    confirmed: true,
  };
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as EventInput;
}

const fechaLabel = new Intl.DateTimeFormat('es-AR', {
  timeZone: EVENT_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const textareaClass =
  'min-h-32 w-full resize-y rounded-xl border-2 border-foreground bg-card px-4 pt-3.5 pb-8 font-sans text-[0.9rem] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring aria-[invalid=true]:border-destructive';

const describedBy = (id: string, hasError: boolean, ...others: string[]) =>
  cn(...others, hasError && `${id}-error`) || undefined;

/**
 * The evento form (openspec events/publishing «What an evento holds» and
 * «Publishing an evento»), laid out as the canvas «Crear evento»: seven
 * numbered sections and the «Así se va a ver» card. It validates what the API
 * validates and hands the payload and the flyers to `onSubmit`; what happens
 * next (publish, edit, refusals, the local draft) belongs to the page that
 * renders it.
 */
export function EventForm({
  alert,
  author,
  cancelHref,
  faculties,
  formLabel = 'Crear evento',
  initialImages,
  initialValues = EMPTY_EVENT_VALUES,
  onRetryFaculties,
  onSaveDraft,
  onSubmit,
  organizerPicker,
  pendingLabel = 'Publicando…',
  restoredValues,
  storedDates = NO_STORED_FECHAS,
  submitLabel,
}: {
  /** A refusal from the server, shown above the publish bar. */
  alert?: React.ReactNode;
  author: { name: string; username: string };
  cancelHref: string;
  faculties: FacultyOption[];
  formLabel?: string;
  /** The flyers the evento already has, in order. */
  initialImages?: StoredEventImage[];
  initialValues?: EventFormValues;
  /** Set when the facultades could not be loaded: offered as «Reintentar» instead of the select. */
  onRetryFaculties?: () => void;
  /** Shows «Guardar borrador»: keeps the values unvalidated, false when it could not. */
  onSaveDraft?: (values: EventFormValues) => boolean;
  /** The flyers in order: a chosen `File`, or a flyer of `initialImages` as given. */
  onSubmit: (input: EventInput, images: (File | StoredEventImage)[]) => Promise<void>;
  organizerPicker?: React.ReactNode;
  pendingLabel?: string;
  /** Values that replace what is typed (a restored draft); the flyers stay. */
  restoredValues?: EventFormValues;
  /**
   * Every fecha the evento has: one left untouched keeps its stored instants,
   * and may stay as it was once it started.
   */
  storedDates?: readonly StoredFecha[];
  submitLabel: string;
}) {
  const { blocked: restricted } = useAccountRestriction();
  const [images, setImages] = useState<EventImage[]>(() => initialImages ?? []);
  const [draftStatus, setDraftStatus] = useState<'saved' | 'failed' | null>(null);
  const resolver = useMemo(() => zodResolver(eventSchemaFor(storedDates)), [storedDates]);
  const {
    control,
    formState: { errors, isSubmitting, submitCount },
    getValues,
    handleSubmit,
    register,
    reset,
    setValue,
    subscribe,
  } = useForm<EventFormValues, unknown, EventFormOutput>({
    defaultValues: initialValues,
    mode: 'onBlur',
    resolver,
    shouldFocusError: false,
  });
  const watched = useWatch({ control });

  useEffect(() => {
    if (restoredValues) reset(restoredValues);
  }, [reset, restoredValues]);

  // «Borrador guardado» only holds until the next change.
  useEffect(
    () => subscribe({ formState: { values: true }, callback: () => setDraftStatus(null) }),
    [subscribe],
  );

  const title = watched.title ?? '';
  const description = watched.description ?? '';
  const category = EVENT_CATEGORIES.find((value) => value === watched.category) ?? null;
  const modality = watched.modality;
  const showsPlace = modality !== 'VIRTUAL';
  const showsOnlineLink = modality === 'VIRTUAL' || modality === 'HYBRID';
  const dates = watched.dates ?? [];
  const dateErrors = dates.map((_, index) => {
    const rowErrors = errors.dates?.[index];
    return rowErrors
      ? {
          date: rowErrors.date?.message,
          startTime: rowErrors.startTime?.message,
          endTime: rowErrors.endTime?.message,
        }
      : undefined;
  });
  const datesError = errors.dates?.message ?? errors.dates?.root?.message;

  const modalityField = register('modality');
  const costField = register('cost');

  const firstFecha = dates[0];
  const firstStart =
    firstFecha?.date && firstFecha.startTime
      ? new Date(jujuyInstant(firstFecha.date, firstFecha.startTime))
      : null;
  const facultyLabel = faculties.find((faculty) => faculty.id === watched.facultyId)?.label;
  const previewPlace =
    modality === 'VIRTUAL'
      ? 'Virtual'
      : [watched.place?.trim(), facultyLabel].filter(Boolean).join(' · ');
  const previewTitle = title.trim() || 'Tu evento';
  const generatedCover = <EventCover category={category} title={title} />;

  const submit = handleSubmit(
    (values) =>
      onSubmit(
        toEventInput(values, storedDates),
        images.map((image) => ('file' in image ? image.file : image)),
      ),
    // react-hook-form would focus in registration order, not in the order the form shows.
    (invalid, event) => {
      const fechaId = firstInvalidFechaId(invalid.dates);
      const form = event?.target instanceof HTMLFormElement ? event.target : null;
      Array.from(form?.querySelectorAll<HTMLElement>('input, select, textarea') ?? [])
        .find(
          (field) =>
            field.id === fechaId || Object.hasOwn(invalid, field.getAttribute('name') ?? ''),
        )
        ?.focus();
    },
  );

  return (
    <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <form aria-label={formLabel} className="grid min-w-0 gap-3.5" noValidate onSubmit={submit}>
        <RestrictionNotice />
        <fieldset aria-label="Datos del evento" className="contents" disabled={restricted}>
          <FormSection number={1} subtitle="Lo primero que se ve" title="Imagen del evento">
            <EventImagesField
              disabled={restricted}
              generatedCover={generatedCover}
              onChange={setImages}
              value={images}
            />
          </FormSection>

          <FormSection number={2} title="Qué es">
            <div className="grid gap-5">
              <FormField
                error={errors.title?.message}
                htmlFor="title"
                id="title"
                label="Nombre del evento"
                requirement="required"
              >
                <div className="relative">
                  <Input
                    aria-describedby={describedBy('title', Boolean(errors.title), 'title-count')}
                    aria-invalid={Boolean(errors.title)}
                    className="pr-20"
                    id="title"
                    maxLength={MAX_TITLE}
                    placeholder="Ej.: Jornada de Programación Competitiva"
                    {...register('title')}
                  />
                  <span
                    className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 font-sans text-sm font-bold text-muted-foreground"
                    id="title-count"
                  >
                    {`${title.length} / ${MAX_TITLE}`}
                  </span>
                </div>
              </FormField>

              <FormField
                error={errors.category?.message}
                group
                id="category"
                label="Tipo"
                requirement="required"
              >
                <div className="flex flex-wrap gap-2">
                  {EVENT_CATEGORIES.map((option) => {
                    const { Icon, ink, label, tint } = eventCategoryStyles[option];
                    const checked = category === option;
                    return (
                      <label className="cursor-pointer" key={option}>
                        <input
                          className="peer sr-only"
                          type="radio"
                          value={option}
                          {...register('category')}
                        />
                        <span
                          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border-[1.5px] border-foreground bg-card px-3 font-sans text-sm font-extrabold text-foreground transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring"
                          style={
                            checked
                              ? { backgroundColor: tint, borderColor: ink, color: ink }
                              : undefined
                          }
                        >
                          <Icon
                            aria-hidden="true"
                            className="size-3.5"
                            strokeWidth={2.3}
                            style={{ color: ink }}
                          />
                          {label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </FormField>

              <FormField
                error={errors.description?.message}
                help="Contá qué se hace, para quién es y qué hay que llevar."
                htmlFor="description"
                id="description"
                label="Descripción"
                requirement="required"
              >
                <div className="relative">
                  <textarea
                    aria-describedby={describedBy(
                      'description',
                      Boolean(errors.description),
                      'description-count',
                      'description-help',
                    )}
                    aria-invalid={Boolean(errors.description)}
                    className={textareaClass}
                    id="description"
                    maxLength={MAX_DESCRIPTION}
                    placeholder="Qué se hace, para quién es y qué hay que llevar."
                    {...register('description')}
                  />
                  <span
                    className="pointer-events-none absolute right-3.5 bottom-3 font-sans text-sm font-bold text-muted-foreground"
                    id="description-count"
                  >
                    {`${description.length} / ${MAX_DESCRIPTION}`}
                  </span>
                </div>
              </FormField>
              <TagField
                id="event-tags"
                values={watched.tags ?? []}
                onChange={(values) => setValue('tags', values, { shouldDirty: true })}
              />
            </div>
          </FormSection>

          <FormSection number={3} subtitle="Hasta 10 fechas" title="Cuándo">
            <Controller
              control={control}
              name="dates"
              render={({ field }) => (
                <EventDatesField
                  announceErrors={submitCount > 0}
                  endDayOf={(row) => {
                    const endsAt = storedFechaOf(row, storedDates)?.endsAt;
                    return endsAt ? jujuyDateParts(endsAt).date : rowEndDay(row);
                  }}
                  errors={dateErrors}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value}
                />
              )}
            />
            <p className="mt-3 font-sans text-sm font-semibold text-muted-foreground">
              En hora de Jujuy. Cada fecha aparece en el calendario.
            </p>
            {datesError ? (
              <p className="mt-2 font-sans text-sm font-bold text-destructive-ink">{datesError}</p>
            ) : null}
          </FormSection>

          <FormSection number={4} title="Dónde">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                className="sm:col-span-2"
                error={errors.modality?.message}
                group
                id="modality"
                label="Modalidad"
                requirement="required"
              >
                <div className="grid gap-2 sm:grid-cols-3">
                  {EVENT_MODALITIES.map((option) => (
                    <label className="cursor-pointer" key={option}>
                      <input
                        className="peer sr-only"
                        type="radio"
                        value={option}
                        {...modalityField}
                        onChange={(event) => {
                          void modalityField.onChange(event);
                          if (event.target.value === 'VIRTUAL') setValue('place', '');
                          if (event.target.value === 'IN_PERSON') setValue('onlineUrl', '');
                        }}
                      />
                      <ChoiceLabel
                        checked={modality === option}
                        className={cn(
                          'w-full rounded-xl',
                          modality === option && 'border-foreground bg-secondary text-foreground',
                        )}
                      >
                        {eventModalityLabels[option]}
                      </ChoiceLabel>
                    </label>
                  ))}
                </div>
              </FormField>

              <FormField
                error={errors.facultyId?.message}
                group={Boolean(onRetryFaculties)}
                htmlFor={onRetryFaculties ? undefined : 'facultyId'}
                id="facultyId"
                label="Facultad"
                requirement="required"
              >
                {onRetryFaculties ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-[10px] border-[1.5px] border-destructive bg-destructive/10 px-3 py-2">
                    <p className="font-sans text-sm font-bold text-destructive-ink" role="alert">
                      No pudimos cargar las facultades.
                    </p>
                    <Button
                      className="ml-auto"
                      onClick={onRetryFaculties}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Reintentar
                    </Button>
                  </div>
                ) : (
                  <Controller
                    control={control}
                    name="facultyId"
                    render={({ field }) => (
                      <Select
                        aria-describedby={describedBy('facultyId', Boolean(errors.facultyId))}
                        aria-invalid={Boolean(errors.facultyId)}
                        id="facultyId"
                        name={field.name}
                        onBlur={field.onBlur}
                        onChange={field.onChange}
                        ref={field.ref}
                        value={field.value}
                      >
                        <option value="">Elegí la facultad</option>
                        {faculties.map((faculty) => (
                          <option key={faculty.id} value={faculty.id}>
                            {faculty.label}
                          </option>
                        ))}
                      </Select>
                    )}
                  />
                )}
              </FormField>

              {showsPlace ? (
                <FormField
                  error={errors.place?.message}
                  htmlFor="place"
                  id="place"
                  label="Aula o espacio"
                  requirement="required"
                >
                  <Input
                    aria-describedby={describedBy('place', Boolean(errors.place))}
                    aria-invalid={Boolean(errors.place)}
                    id="place"
                    maxLength={MAX_PLACE}
                    placeholder="Ej.: Aula 15"
                    {...register('place')}
                  />
                </FormField>
              ) : null}

              {showsOnlineLink ? (
                <FormField
                  className="sm:col-span-2"
                  error={errors.onlineUrl?.message}
                  help="Meet, Zoom, YouTube o donde se transmita."
                  htmlFor="onlineUrl"
                  id="onlineUrl"
                  label="Link de la transmisión"
                  requirement="optional"
                >
                  <Input
                    aria-describedby={describedBy(
                      'onlineUrl',
                      Boolean(errors.onlineUrl),
                      'onlineUrl-help',
                    )}
                    aria-invalid={Boolean(errors.onlineUrl)}
                    id="onlineUrl"
                    inputMode="url"
                    maxLength={MAX_LINK}
                    placeholder="https://meet.google.com/…"
                    type="url"
                    {...register('onlineUrl')}
                  />
                </FormField>
              ) : null}

              <FormField
                className="sm:col-span-2"
                error={errors.audience?.message}
                group
                help="Define en qué filtros aparece. Igual lo ve cualquiera que lo busque."
                id="audience"
                label="¿Para quiénes es?"
                requirement="required"
              >
                <div
                  className={cn(
                    'grid gap-2',
                    initialValues.audience === 'UNIVERSITY' ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
                  )}
                >
                  {EVENT_AUDIENCES.filter(
                    (option) => option !== 'UNIVERSITY' || initialValues.audience === option,
                  ).map((option) => (
                    <label className="cursor-pointer" key={option}>
                      <input
                        className="peer sr-only"
                        type="radio"
                        value={option}
                        {...register('audience')}
                      />
                      <ChoiceLabel
                        checked={watched.audience === option}
                        className={cn(
                          'w-full rounded-xl',
                          watched.audience === option &&
                            'border-foreground bg-secondary text-foreground',
                        )}
                      >
                        {eventAudienceLabels[option]}
                      </ChoiceLabel>
                    </label>
                  ))}
                </div>
              </FormField>
            </div>
          </FormSection>

          <FormSection number={5} requirement="optional" title="Inscripción y cupo">
            <div className="grid gap-5 sm:grid-cols-[1fr_1.4fr]">
              <FormField
                className="sm:col-span-2"
                error={errors.registrationUrl?.message}
                help="Si hay que anotarse, pegá acá tu formulario. DevsProject no toma inscripciones ni cobra entradas."
                htmlFor="registrationUrl"
                id="registrationUrl"
                label="Link de inscripción"
                requirement="optional"
              >
                <Input
                  aria-describedby={describedBy(
                    'registrationUrl',
                    Boolean(errors.registrationUrl),
                    'registrationUrl-help',
                  )}
                  aria-invalid={Boolean(errors.registrationUrl)}
                  id="registrationUrl"
                  inputMode="url"
                  maxLength={MAX_LINK}
                  placeholder="https://forms.gle/…"
                  type="url"
                  {...register('registrationUrl')}
                />
              </FormField>

              <FormField
                error={errors.capacity?.message}
                help="Informativo: lo controla el organizador."
                htmlFor="capacity"
                id="capacity"
                label="Cupo"
                requirement="optional"
              >
                <div className="flex items-center gap-2">
                  <Input
                    aria-describedby={describedBy(
                      'capacity',
                      Boolean(errors.capacity),
                      'capacity-help',
                    )}
                    aria-invalid={Boolean(errors.capacity)}
                    className="max-w-32"
                    id="capacity"
                    inputMode="numeric"
                    max={MAX_CAPACITY}
                    min={1}
                    step={1}
                    type="number"
                    {...register('capacity')}
                  />
                  <span className="font-sans text-sm font-bold text-muted-foreground">lugares</span>
                </div>
              </FormField>

              <div className="grid gap-3">
                <FormField group id="cost" label="Costo" requirement="optional">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['FREE', 'Gratis'],
                        ['PAID', 'Con costo'],
                      ] as const
                    ).map(([option, label]) => (
                      <label className="cursor-pointer" key={option}>
                        <input
                          className="peer sr-only"
                          type="radio"
                          value={option}
                          {...costField}
                          onChange={(event) => {
                            void costField.onChange(event);
                            if (event.target.value === 'FREE') setValue('priceNote', '');
                          }}
                        />
                        <ChoiceLabel
                          checked={watched.cost === option}
                          className={cn(
                            'w-full rounded-xl',
                            watched.cost === option &&
                              'border-foreground bg-secondary text-foreground',
                          )}
                        >
                          {label}
                        </ChoiceLabel>
                      </label>
                    ))}
                  </div>
                </FormField>
                {watched.cost === 'PAID' ? (
                  <FormField
                    error={errors.priceNote?.message}
                    htmlFor="priceNote"
                    id="priceNote"
                    label="Precio"
                    requirement="required"
                  >
                    <Input
                      aria-describedby={describedBy('priceNote', Boolean(errors.priceNote))}
                      aria-invalid={Boolean(errors.priceNote)}
                      id="priceNote"
                      maxLength={MAX_PRICE_NOTE}
                      placeholder="Ej.: $500 la entrada general"
                      {...register('priceNote')}
                    />
                  </FormField>
                ) : null}
              </div>
            </div>
          </FormSection>

          <FormSection number={6} title="Quién organiza">
            {organizerPicker}
            <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-foreground bg-secondary px-4 py-3">
              <span
                aria-hidden="true"
                className="grid size-[34px] shrink-0 place-items-center rounded-full border-[1.5px] border-foreground bg-card font-sans text-sm font-extrabold text-card-foreground"
              >
                {author.name.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="font-sans text-sm font-extrabold text-card-foreground">
                  {author.name}
                </p>
                <p className="font-sans text-sm font-semibold text-muted-foreground">
                  {`@${author.username}`}
                </p>
              </div>
            </div>
            <p className="mt-3 font-sans text-sm font-semibold text-muted-foreground">
              Los eventos se publican siempre con tu cuenta, nunca como anónimos.
            </p>
          </FormSection>

          <FormSection number={7} title="Publicación">
            <p className="rounded-xl border-[1.5px] border-primary bg-secondary px-4 py-3 font-sans text-sm font-semibold leading-relaxed text-secondary-foreground">
              {formLabel === 'Crear evento' && 'Se publica al instante. '}
              Que esté publicado no significa que sea correcto: si no cumple las{' '}
              <Link className="text-link underline underline-offset-4" href="/normas">
                normas
              </Link>
              , se puede reportar y moderación puede retirarlo.
            </p>
            <div className="mt-4">
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3"
                htmlFor="confirmed"
              >
                <input
                  aria-describedby={describedBy('confirmed', Boolean(errors.confirmed))}
                  aria-invalid={Boolean(errors.confirmed)}
                  className="size-5 shrink-0 appearance-auto accent-primary"
                  id="confirmed"
                  type="checkbox"
                  {...register('confirmed')}
                />
                <span className="font-sans text-sm font-semibold leading-snug text-secondary-foreground">
                  {CONFIRMATION}
                </span>
              </label>
              {errors.confirmed?.message ? (
                <p
                  className="mt-2 font-sans text-sm font-bold text-destructive-ink"
                  id="confirmed-error"
                >
                  {errors.confirmed.message}
                </p>
              ) : null}
            </div>
          </FormSection>

          {alert}

          <div className="sticky bottom-0 z-30 flex items-center justify-end gap-3 border-t-[1.5px] border-foreground bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:border-t-0 lg:bg-transparent lg:p-0">
            {onSaveDraft ? (
              <div className="mr-auto flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <Button
                  className="shrink-0 px-2 text-secondary-foreground"
                  onClick={() => setDraftStatus(onSaveDraft(getValues()) ? 'saved' : 'failed')}
                  type="button"
                  variant="ghost"
                >
                  Guardar borrador
                </Button>
                <p
                  aria-live="polite"
                  className={cn(
                    'font-sans text-sm font-bold',
                    draftStatus === 'failed' ? 'text-destructive-ink' : 'text-muted-foreground',
                  )}
                  role="status"
                >
                  {draftStatus === 'saved' ? 'Borrador guardado' : null}
                  {draftStatus === 'failed'
                    ? 'No se pudo guardar el borrador en este navegador.'
                    : null}
                </p>
              </div>
            ) : null}
            <Button asChild className="hidden sm:inline-flex" variant="outline">
              <Link href={cancelHref}>Cancelar</Link>
            </Button>
            <Button className="w-full sm:w-auto" disabled={isSubmitting} type="submit">
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Check aria-hidden="true" className="size-4" />
              )}
              {isSubmitting ? pendingLabel : submitLabel}
            </Button>
          </div>
        </fieldset>
      </form>

      <aside aria-label="Así se va a ver" className="grid gap-3.5 lg:sticky lg:top-6">
        <p className="flex items-center gap-2 font-sans text-sm font-extrabold tracking-[0.14em] text-muted-foreground uppercase">
          <Eye aria-hidden="true" className="size-4" />
          Así se va a ver
        </p>
        <article className="rounded-2xl border-[1.5px] border-foreground bg-card p-3.5">
          <div className="relative aspect-square overflow-hidden rounded-2xl border-[1.5px] border-foreground">
            {images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local object URL preview
              <img
                alt={`Flyer de ${previewTitle}`}
                className="size-full object-cover"
                src={images[0].url}
              />
            ) : (
              generatedCover
            )}
          </div>
          <div className="mt-3 grid gap-1.5">
            {category ? (
              <span
                className="inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-0.5 font-sans text-sm font-extrabold"
                style={{
                  backgroundColor: eventCategoryStyles[category].tint,
                  color: eventCategoryStyles[category].ink,
                }}
              >
                {eventCategoryStyles[category].label}
              </span>
            ) : null}
            <h3 className="font-sans text-[1.0625rem] leading-tight font-extrabold tracking-[-0.02em] break-words text-card-foreground">
              {previewTitle}
            </h3>
            {firstStart && !Number.isNaN(firstStart.getTime()) ? (
              <p className="font-sans text-sm font-bold text-secondary-foreground">
                {fechaLabel.format(firstStart)}
              </p>
            ) : null}
            {previewPlace ? (
              <p className="font-sans text-sm font-semibold text-muted-foreground">
                {previewPlace}
              </p>
            ) : null}
            <p className="font-sans text-sm font-bold text-muted-foreground">
              Nuevo · 0 interesados
            </p>
          </div>
        </article>
        <div className="relative overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card px-5 py-5">
          <h3 className="font-sans text-[1.0625rem] font-extrabold tracking-[-0.02em] text-card-foreground">
            Un buen evento…
          </h3>
          <ul className="relative z-10 mt-3 grid gap-3 pr-24 font-sans text-sm leading-snug font-medium text-secondary-foreground">
            {[
              'tiene un flyer que se lee en chiquito.',
              'dice para quién es.',
              'aclara si hay que anotarse.',
            ].map((tip) => (
              <li className="flex gap-2" key={tip}>
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                {tip}
              </li>
            ))}
          </ul>
          <Image
            alt=""
            className="absolute -bottom-1 right-0 h-auto w-28"
            height={298}
            src="/assets/ilustraciones/gato-idea.webp"
            width={300}
          />
        </div>
      </aside>
    </div>
  );
}
