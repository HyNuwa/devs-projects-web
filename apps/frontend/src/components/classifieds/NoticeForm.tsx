'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Camera, Check, ImagePlus, Lock, MapPin, Package, Search, X } from 'lucide-react';
import { FormField } from '@/components/experiences/forms/FormSection';
import { TagField } from '@/components/tags/PublicationTags';
import { Illustration, focusRing } from '@/components/home/home-ui';
import { Breadcrumb, Button, Input, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { getApiError } from '@/lib/apiHelpers';
import {
  composeSchedule,
  parseSchedule,
  scheduleDays,
  scheduleTimes,
  type ScheduleBlocks,
} from '@/lib/classified-schedule';
import {
  categories,
  getEditableNotice,
  intents,
  methods,
  modalities,
  noticePath,
  noticePhoto,
  noticeReviewReason,
  priceModes,
  saveNoticeForm,
  tutoringIntent,
  type EditableNotice,
  type Intent,
} from '@/lib/classifieds-client';
import { useClassifiedSubjects } from '@/lib/use-classified-subjects';
import { useFacultyOptions } from '@/lib/use-faculty-options';
import { useAuthStore } from '@/stores/authStore';
import { CatalogFeedback } from './CatalogFeedback';
import { IntentChip, primaryAction, secondaryAction } from './listing-parts';

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_SUBJECTS = 10;
const MAX_SCHEDULE = 200;
const PHOTO_LIMIT_ERROR = 'Elegí hasta cinco fotos de 5 MB cada una.';

const control =
  'min-h-11 w-full rounded-xl border-[1.5px] border-foreground bg-card px-3 py-2 font-sans text-[0.9375rem] text-foreground';
const chipText =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border-[1.5px] border-foreground bg-card px-4 font-sans text-sm font-bold text-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link peer-disabled:cursor-not-allowed peer-disabled:opacity-60';

const intentHints: Record<Intent, string> = {
  SELL: 'Libros, calculadoras, apuntes o equipos que ya no usás.',
  SEEK_ITEM: 'Algo que necesitás para cursar.',
  OFFER_TUTORING: 'Ayudás con materias que ya aprobaste.',
  SEEK_TUTORING: 'Querés ayuda con una materia.',
};
const conditionChoices = ['Nuevo', 'Como nuevo', 'Usado', 'Con detalles'];

type NoticeFieldName =
  | 'title'
  | 'description'
  | 'facultyId'
  | 'category'
  | 'condition'
  | 'subjectIds'
  | 'modality'
  | 'schedule'
  | 'price'
  | 'contactValue'
  | 'confirmed';

type NoticeErrors = Partial<Record<NoticeFieldName, string>>;

function validateNotice(
  form: FormData,
  intent: Intent,
  priceMode: keyof typeof priceModes,
  badPriceInput: boolean,
): NoticeErrors {
  const errors: NoticeErrors = {};
  const text = (field: NoticeFieldName) => String(form.get(field) ?? '').trim();
  const title = text('title');
  if (!title) errors.title = 'Ingresá un título.';
  else if (!/[\p{L}\p{N}]/u.test(title)) errors.title = 'El título necesita letras o números.';
  if (!text('description')) errors.description = 'Ingresá una descripción.';
  if (!text('facultyId')) errors.facultyId = 'Elegí una facultad.';

  if (tutoringIntent(intent)) {
    const subjects = form.getAll('subjectIds');
    if (subjects.length > MAX_SUBJECTS) errors.subjectIds = 'Elegí hasta diez materias.';
    if (intent === 'OFFER_TUTORING' && !text('modality')) errors.modality = 'Elegí una modalidad.';
    if (text('schedule').length > MAX_SCHEDULE)
      errors.schedule = 'La disponibilidad puede tener hasta 200 caracteres.';
  } else {
    if (!text('category')) errors.category = 'Elegí una categoría.';
    if (intent === 'SELL' && !text('condition'))
      errors.condition = 'Ingresá el estado del artículo.';
  }

  const rawPrice = text('price');
  const price = Number(rawPrice);
  if (badPriceInput || (rawPrice && (!Number.isInteger(price) || price < 1))) {
    errors.price = 'Ingresá un precio entero mayor que cero.';
  } else if (price > 2147483647) {
    errors.price = 'El precio no puede superar los 2147483647 pesos.';
  } else if (!rawPrice && intent === 'SELL' && priceMode === 'FIXED') {
    errors.price = 'Ingresá el precio.';
  }

  const contact = text('contactValue');
  if (!contact) errors.contactValue = 'Ingresá un dato de contacto.';
  else {
    switch (form.get('contactMethod')) {
      case 'EMAIL':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(contact) || /[?&#%]/u.test(contact))
          errors.contactValue = 'Ingresá un correo electrónico válido.';
        break;
      case 'TELEGRAM':
        if (!/^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(contact))
          errors.contactValue = 'Ingresá un usuario de Telegram válido.';
        break;
      case 'WHATSAPP':
        if (!/^[1-9][0-9]{7,14}$/.test(contact.replace(/[\s()+-]/g, '')))
          errors.contactValue = 'Ingresá un número de WhatsApp válido.';
        break;
    }
  }
  if (form.get('confirmed') !== 'on') errors.confirmed = 'Confirmá que tu aviso cumple las normas.';
  return errors;
}

export function NoticeForm({ id }: { id?: string }) {
  const viewer = useAuthStore((state) => state.user?.id);
  const loading = useAuthStore((state) => state.isLoading);
  const [editable, setEditable] = useState<{ viewer: string; notice: EditableNotice } | null>(null);
  const [failed, setFailed] = useState('');
  const route = id ? `${noticePath(id)}/editar` : '/clasificados/nuevo';

  useEffect(() => {
    if (loading || !viewer || !id) return;
    let active = true;
    void getEditableNotice(id)
      .then((notice) => {
        if (active) {
          setFailed('');
          setEditable({ viewer, notice });
        }
      })
      .catch(() => {
        if (active) setFailed(viewer);
      });
    return () => {
      active = false;
    };
  }, [id, loading, viewer]);

  return (
    <main className="page-container grid grid-cols-1 gap-6 pb-16 pt-5 sm:pt-6">
      <Breadcrumb
        aria-label="Ruta"
        items={[
          { href: '/clasificados', label: 'Clasificados' },
          { label: id ? 'Editar aviso' : 'Publicar' },
        ]}
      />
      <header className="max-w-3xl">
        <h1 className="text-balance font-sans text-[2.5rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[3.5rem]">
          {id ? 'Editar aviso' : 'Publicar aviso'}
          <span aria-hidden="true" className="text-orange">
            .
          </span>
        </h1>
        <p className="mt-3 font-sans text-base font-medium text-secondary-foreground sm:text-lg">
          Vendé lo que ya no usás, buscá lo que te falta o armá una tutoría con otros estudiantes.
        </p>
      </header>
      {loading ? (
        <LoadingState />
      ) : !viewer ? (
        <div className="grid max-w-xl justify-items-start gap-3 rounded-2xl border-[1.5px] border-foreground bg-card p-6">
          <p className="font-sans text-base font-semibold text-foreground">
            Necesitás una cuenta para publicar. El contacto solo se muestra a quien inicia sesión.
          </p>
          <Link className={primaryAction} href={loginHrefForReturnPath(route)}>
            Ingresá para continuar
          </Link>
        </div>
      ) : !id ? (
        <NoticeFields key={viewer} />
      ) : failed === viewer ? (
        <p className="font-sans font-semibold" role="alert">
          Aviso no disponible.
        </p>
      ) : editable?.viewer === viewer ? (
        <NoticeFields key={`${id}:${viewer}`} notice={editable.notice} />
      ) : (
        <LoadingState heading="Cargando aviso…" />
      )}
    </main>
  );
}

function Section({
  children,
  hint,
  id,
  step,
  title,
}: {
  children: ReactNode;
  hint?: string;
  id: string;
  step: number;
  title: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-2xl border-[1.5px] border-foreground bg-card p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground font-sans text-sm font-extrabold text-background"
        >
          {step}
        </span>
        <div>
          <h2
            className="font-sans text-[1.25rem] font-extrabold tracking-[-0.03em] text-foreground"
            id={`${id}-title`}
          >
            {title}
          </h2>
          {hint ? (
            <p className="mt-0.5 font-sans text-sm font-medium text-secondary-foreground">{hint}</p>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5">{children}</div>
    </section>
  );
}

/** A radio group drawn as the concept's pill chips. */
function ChoiceChips<T extends string>({
  choices,
  describedBy,
  name,
  onChange,
  value,
}: {
  choices: { value: T; label: string }[];
  describedBy?: string;
  name: string;
  onChange: (value: T) => void;
  value: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {choices.map((choice) => (
        <label key={choice.value}>
          <input
            aria-describedby={describedBy}
            checked={value === choice.value}
            className="peer sr-only"
            name={name}
            onChange={() => onChange(choice.value)}
            type="radio"
            value={choice.value}
          />
          <span className={chipText}>{choice.label}</span>
        </label>
      ))}
    </div>
  );
}

/** Day or time-of-day toggles: checkboxes drawn as chips, not submitted on their own. */
function ToggleChips<T extends string>({
  onChange,
  selected,
  values,
}: {
  onChange: (values: T[]) => void;
  selected: T[];
  values: readonly T[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value) => (
        <label key={value}>
          <input
            checked={selected.includes(value)}
            className="peer sr-only"
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...selected, value]
                  : selected.filter((other) => other !== value),
              )
            }
            type="checkbox"
          />
          <span className={cn(chipText, 'min-w-14 rounded-xl')}>{value}</span>
        </label>
      ))}
    </div>
  );
}

type DraftPhoto = { file: File; url: string };

function objectUrl(file: File) {
  return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
}

function revoke(photos: DraftPhoto[]) {
  if (typeof URL.revokeObjectURL !== 'function') return;
  for (const { url } of photos) if (url) URL.revokeObjectURL(url);
}

/**
 * Five photo slots in place of the native file input. New photos replace the saved
 * ones on save, so saved photos show only while no new one is chosen.
 */
function PhotoSlots({
  current,
  onAdd,
  onRemove,
  photos,
}: {
  current: { id: string; src: string }[];
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
  photos: DraftPhoto[];
}) {
  const filled = photos.length || current.length;
  // Five saved photos leave no free slot, so replacing them is an action below the grid.
  const replaceAll = !photos.length && current.length >= MAX_PHOTOS;
  const fileInput = (
    <input
      accept="image/jpeg,image/png,image/webp"
      className="absolute inset-0 size-full cursor-pointer opacity-0"
      multiple
      onChange={(event) => {
        onAdd(Array.from(event.target.files ?? []));
        event.target.value = '';
      }}
      type="file"
    />
  );
  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5" role="list">
        {Array.from({ length: MAX_PHOTOS }, (_, index) => {
          const draft = photos[index];
          const saved = photos.length ? undefined : current[index];
          const add = index === filled && photos.length < MAX_PHOTOS;
          return (
            <li className="relative aspect-square" key={index}>
              {draft || saved ? (
                <div className="relative size-full overflow-hidden rounded-xl border-[1.5px] border-foreground bg-muted">
                  {draft?.url || saved ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local preview or an API photo
                    <img
                      alt={draft ? `Foto nueva ${index + 1}` : `Foto ${index + 1} actual`}
                      className="size-full object-cover"
                      src={draft?.url || saved?.src}
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center break-all p-2 text-center font-sans text-xs font-semibold text-secondary-foreground">
                      {draft?.file.name}
                    </span>
                  )}
                  {index === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-foreground px-2 py-0.5 font-sans text-xs font-bold text-background">
                      Portada
                    </span>
                  ) : null}
                  {draft ? (
                    <button
                      aria-label={`Quitar foto ${index + 1}`}
                      className={cn(
                        'absolute right-0 top-0 flex size-11 items-center justify-center rounded-full',
                        focusRing,
                      )}
                      onClick={() => onRemove(index)}
                      type="button"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full border-[1.5px] border-foreground bg-card">
                        <X aria-hidden="true" className="size-4" strokeWidth={2.4} />
                      </span>
                    </button>
                  ) : null}
                </div>
              ) : add ? (
                <label className="relative flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-foreground bg-background text-center hover:bg-secondary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link">
                  {fileInput}
                  <ImagePlus
                    aria-hidden="true"
                    className="size-6 text-foreground"
                    strokeWidth={1.8}
                  />
                  <span className="px-1 font-sans text-sm font-bold text-foreground">
                    {current.length && !photos.length
                      ? 'Cambiar fotos'
                      : index
                        ? 'Agregar más'
                        : 'Agregar fotos'}
                  </span>
                </label>
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-line"
                >
                  <Camera className="size-5 text-muted-foreground" strokeWidth={1.6} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {replaceAll ? (
        <label className="relative mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-foreground bg-background px-4 font-sans text-sm font-bold text-foreground hover:bg-secondary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link sm:inline-flex sm:w-auto">
          {fileInput}
          <ImagePlus aria-hidden="true" className="size-5" strokeWidth={1.8} />
          <span>Cambiar fotos</span>
        </label>
      ) : null}
    </>
  );
}

type SubjectOption = { id: string; name: string; code: string | null };

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function subjectLabel({ name, code }: SubjectOption) {
  return code ? `${name} · ${code}` : name;
}

/** Search the subject catalog and pick up to ten, as removable chips. */
function SubjectPicker({
  disabled,
  error,
  feedback,
  onChange,
  options,
  selected,
}: {
  disabled: boolean;
  error?: string;
  feedback: ReactNode;
  onChange: (ids: string[]) => void;
  options: SubjectOption[];
  selected: string[];
}) {
  const [query, setQuery] = useState('');
  const chosen = selected
    .map((id) => options.find((option) => option.id === id))
    .filter((option): option is SubjectOption => Boolean(option));
  const needle = normalize(query.trim());
  const suggestions = options
    .filter(({ id }) => !selected.includes(id))
    .filter((option) => !needle || normalize(subjectLabel(option)).includes(needle))
    .slice(0, 8);
  const full = selected.length >= MAX_SUBJECTS;
  return (
    <FormField
      className="grid"
      error={error}
      group
      help={`Hasta ${MAX_SUBJECTS} materias.`}
      id="notice-subjectIds"
      label="Materias"
      requirement="optional"
    >
      {selected.map((id) => (
        <input key={id} name="subjectIds" type="hidden" value={id} />
      ))}
      {/* Disables the picker while the catalog is unavailable, but not the retry below. */}
      <fieldset className="m-0 grid min-w-0 gap-3 border-0 p-0" disabled={disabled}>
        {chosen.length ? (
          <ul aria-label="Materias elegidas" className="flex flex-wrap gap-2" role="list">
            {chosen.map((option) => (
              <li key={option.id}>
                <button
                  aria-label={`Quitar ${option.name}`}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-foreground bg-pastel-green px-4 font-sans text-sm font-bold text-success-ink',
                    focusRing,
                  )}
                  onClick={() => onChange(selected.filter((other) => other !== option.id))}
                  type="button"
                >
                  {subjectLabel(option)}
                  <X aria-hidden="true" className="size-4" strokeWidth={2.4} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2}
          />
          <input
            aria-label="Buscar materia"
            className={cn(control, 'pl-9')}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscá por nombre o código"
            type="search"
            value={query}
          />
        </div>
        {suggestions.length ? (
          <ul aria-label="Materias sugeridas" className="flex flex-wrap gap-2" role="list">
            {suggestions.map((option) => (
              <li key={option.id}>
                <button
                  aria-label={`Agregar ${subjectLabel(option)}`}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-full border-[1.5px] border-foreground bg-card px-4 font-sans text-sm font-bold text-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60',
                    focusRing,
                  )}
                  disabled={full}
                  onClick={() => {
                    onChange([...selected, option.id]);
                    setQuery('');
                  }}
                  type="button"
                >
                  + {subjectLabel(option)}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>
      {feedback}
    </FormField>
  );
}

/** The draft as the listing card will show it. Nothing is saved until Publicar. */
function DraftPreview({
  detail,
  intent,
  photo,
  price,
  subjects,
  title,
}: {
  detail: string;
  intent: Intent;
  photo?: string;
  price: string;
  subjects: string[];
  title: string;
}) {
  const amount = Number(price);
  const shownPrice =
    price && Number.isInteger(amount) && amount > 0 ? `$ ${amount.toLocaleString('es-AR')}` : null;
  return (
    <section aria-labelledby="notice-preview" className="grid gap-3">
      <h2
        className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-secondary-foreground"
        id="notice-preview"
      >
        Así se va a ver
      </h2>
      <div className="flex gap-3 rounded-[14px] border-[1.5px] border-foreground bg-card p-3 shadow-[5px_5px_0_var(--foreground)]">
        <div className="flex size-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border-[1.5px] border-foreground bg-muted">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview or an API photo
            <img alt="" className="size-full object-cover" src={photo} />
          ) : (
            <Package
              aria-hidden="true"
              className="size-8 text-muted-foreground"
              strokeWidth={1.5}
            />
          )}
        </div>
        <div className="min-w-0 grow">
          <IntentChip intent={intent} />
          <p className="mt-1.5 line-clamp-2 break-words font-sans text-[0.9375rem] font-extrabold leading-tight text-foreground">
            {title.trim() || 'Tu título'}
          </p>
          {subjects.length ? (
            <p className="mt-0.5 truncate font-sans text-xs font-semibold text-muted-foreground">
              {subjects.join(' · ')}
            </p>
          ) : null}
          {shownPrice ? (
            <p className="mt-1 font-sans text-lg font-extrabold text-foreground">{shownPrice}</p>
          ) : null}
          {detail ? (
            <p className="mt-1 truncate font-sans text-xs font-semibold text-secondary-foreground">
              {detail}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Tips({ tutoring }: { tutoring: boolean }) {
  const tips = tutoring
    ? [
        'Contá qué materias aprobaste y cómo explicás.',
        'Marcá los días y horarios en que podés.',
        'Aclará si el precio es por hora o por clase.',
      ]
    : [
        'Sacá fotos con buena luz y mostrá los detalles.',
        'Contá el estado real para evitar idas y vueltas.',
        'Poné un precio justo o escuchá ofertas.',
      ];
  return (
    <aside
      aria-labelledby="notice-tips"
      className="relative overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-yellow p-5"
    >
      <h2
        className="font-sans text-lg font-extrabold tracking-[-0.02em] text-foreground"
        id="notice-tips"
      >
        Consejos para publicar
      </h2>
      <ul className="mt-3 grid gap-2.5 pr-24">
        {tips.map((tip) => (
          <li
            className="flex items-start gap-2 font-sans text-sm font-medium text-foreground"
            key={tip}
          >
            <Check
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-success-ink"
              strokeWidth={2.4}
            />
            {tip}
          </li>
        ))}
      </ul>
      <Illustration
        className="absolute -bottom-1 -right-1 h-auto w-24"
        name={tutoring ? 'gatoIdea' : 'gatoChecklist'}
        sizes="96px"
      />
    </aside>
  );
}

function NoticeFields({ notice }: { notice?: EditableNotice }) {
  const router = useRouter();
  const { faculties, retryFaculties } = useFacultyOptions();
  const [intent, setIntent] = useState<Intent>(notice?.intent ?? 'SELL');
  const tutoring = tutoringIntent(intent);
  const { subjects, subjectStatus, retrySubjects } = useClassifiedSubjects(tutoring);
  const [priceMode, setPriceMode] = useState(notice?.priceMode ?? 'FIXED');
  const [tags, setTags] = useState(() => notice?.tags?.map(({ label }) => label) ?? []);
  const [draft, setDraft] = useState({
    title: notice?.title ?? '',
    description: notice?.description ?? '',
    facultyId: notice?.facultyId ?? '',
    category: notice?.category ?? '',
    condition: notice?.condition ?? '',
    delivery: notice?.delivery ?? '',
    modality: notice?.modality ?? '',
    price: notice?.price ? String(notice.price) : '',
    contactMethod: notice?.contactMethod ?? 'EMAIL',
    contactValue: notice?.contactValue ?? '',
  });
  const [selectedSubjects, setSelectedSubjects] = useState(
    notice?.subjects.map(({ subject }) => subject.id) ?? [],
  );
  const [schedule, setSchedule] = useState<ScheduleBlocks>(() => parseSchedule(notice?.schedule));
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const photosRef = useRef(photos);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<NoticeErrors>({});
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => revoke(photosRef.current), []);

  const subjectOptions: SubjectOption[] = [
    ...(notice?.subjects
      .map(({ subject }) => ({ id: subject.id, name: subject.name, code: subject.code ?? null }))
      .filter(({ id }) => !subjects.some((subject) => subject.id === id)) ?? []),
    ...subjects.map(({ id, name, code }) => ({ id, name, code: code ?? null })),
  ];
  const savedPhotos =
    notice && !remove
      ? [...notice.photos]
          .sort((a, b) => a.position - b.position)
          .map((photo) => ({ id: photo.id, src: noticePhoto(notice.id, photo.id) }))
      : [];
  /** An inline error describes the submitted value, so it goes once that value changes. */
  const clearError = (name: string) =>
    setErrors((current) => {
      if (!(name in current)) return current;
      const next = { ...current };
      delete next[name as NoticeFieldName];
      return next;
    });
  const set = (key: keyof typeof draft) => (value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    clearError(key);
  };
  const field = (name: NoticeFieldName) => ({
    id: `notice-${name}`,
    htmlFor: `notice-${name}`,
    error: errors[name],
  });
  const input = (name: NoticeFieldName) => ({
    id: `notice-${name}`,
    name,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `notice-${name}-error` : undefined,
  });
  const describedBy = (name: NoticeFieldName) =>
    errors[name] ? `notice-${name}-error` : undefined;

  function chooseIntent(next: Intent) {
    setIntent(next);
    setErrors({});
    revoke(photos);
    setPhotos([]);
  }

  function addPhotos(files: File[]) {
    setError('');
    const fits = files.filter((file) => file.size <= MAX_PHOTO_BYTES);
    const room = MAX_PHOTOS - photos.length;
    if (fits.length !== files.length || fits.length > room) setError(PHOTO_LIMIT_ERROR);
    const added = fits.slice(0, Math.max(room, 0)).map((file) => ({ file, url: objectUrl(file) }));
    if (added.length) setPhotos([...photos, ...added]);
  }

  function removePhoto(index: number) {
    revoke([photos[index]]);
    setPhotos(photos.filter((_, position) => position !== index));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const priceControl = event.currentTarget.elements.namedItem('price');
    const nextErrors = validateNotice(
      form,
      intent,
      priceMode,
      priceControl instanceof HTMLInputElement && priceControl.validity.badInput,
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const files = photos.map(({ file }) => file);
    if (files.length > MAX_PHOTOS || files.some((file) => file.size > MAX_PHOTO_BYTES)) {
      setError(PHOTO_LIMIT_ERROR);
      return;
    }
    const fields: Record<string, unknown> = { intent, confirmed: form.get('confirmed') === 'on' };
    for (const [key, value] of form.entries()) {
      if (typeof value !== 'string' || !value.trim() || ['confirmed', 'subjectIds'].includes(key))
        continue;
      fields[key] = key === 'price' ? Number(value) : value.trim();
    }
    if (tutoring) fields.subjectIds = form.getAll('subjectIds');
    if (tags.length || notice?.tags?.length) fields.tags = tags;
    setBusy(true);
    try {
      const saved = await saveNoticeForm(
        notice?.id,
        fields,
        remove || files.length ? files : undefined,
      );
      if (saved.status === 'PENDING_REVIEW') {
        setOutcome(noticeReviewReason(saved.reviewReason) ?? 'Tu aviso quedó en revisión previa.');
      } else if (
        saved.status !== 'PUBLISHED' ||
        saved.availability !== 'ACTIVE' ||
        Date.parse(saved.expiresAt) <= Date.now()
      ) {
        setOutcome('Guardamos los cambios. Podés revisar su disponibilidad en Mis envíos.');
      } else {
        router.push(noticePath(saved.id));
      }
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  if (outcome)
    return (
      <div className="grid max-w-xl justify-items-start gap-3 rounded-2xl border-[1.5px] border-foreground bg-card p-6">
        <p className="font-sans text-base font-semibold text-foreground" role="status">
          {outcome}
        </p>
        <Link className={secondaryAction} href="/profile/me">
          Ir a Mi perfil
        </Link>
      </div>
    );

  const facultyLabel =
    faculties.find(({ id }) => id === draft.facultyId)?.label ??
    (notice && notice.facultyId === draft.facultyId ? notice.faculty.shortName : '');
  const conditions = [
    ...conditionChoices,
    ...(draft.condition && !conditionChoices.includes(draft.condition) ? [draft.condition] : []),
  ];
  const previewDetail = tutoring
    ? [draft.modality && modalities[draft.modality as keyof typeof modalities], facultyLabel]
    : [
        draft.category && categories[draft.category as keyof typeof categories],
        intent === 'SELL' && draft.condition,
        facultyLabel,
      ];

  const title = (
    <FormField {...field('title')} label="Título">
      <Input
        className={control}
        {...input('title')}
        maxLength={120}
        onChange={(event) => set('title')(event.target.value)}
        placeholder={
          tutoring ? 'Ej.: Clases de Análisis Matemático I' : 'Ej.: Calculadora Casio fx-991'
        }
        required
        value={draft.title}
      />
      <p
        aria-hidden="true"
        className="mt-1 text-right font-sans text-xs font-semibold text-muted-foreground"
      >
        {draft.title.length}/120
      </p>
    </FormField>
  );
  const description = (
    <FormField {...field('description')} className="grid" label="Descripción">
      <textarea
        {...input('description')}
        className={cn(control, 'min-h-32')}
        maxLength={2000}
        onChange={(event) => set('description')(event.target.value)}
        placeholder={
          tutoring
            ? 'Contá cómo explicás, qué temas cubrís y para quién es.'
            : 'Contá qué incluye, cómo está y por qué lo vendés.'
        }
        required
        rows={5}
        value={draft.description}
      />
    </FormField>
  );
  const faculty = (
    <>
      <FormField {...field('facultyId')} className="grid" label="Facultad">
        <select
          {...input('facultyId')}
          className={control}
          onChange={(event) => set('facultyId')(event.target.value)}
          required
          value={draft.facultyId}
        >
          <option value="">Elegí una facultad</option>
          {notice && !faculties.some(({ id }) => id === notice.facultyId) ? (
            <option value={notice.facultyId}>{notice.faculty.shortName}</option>
          ) : null}
          {faculties.map(({ id, label: name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </FormField>
      {retryFaculties ? (
        <Button onClick={retryFaculties} type="button" variant="outline">
          Volver a cargar facultades
        </Button>
      ) : null}
    </>
  );
  const price = (
    <>
      {intent === 'SELL' ? (
        <FormField group id="notice-priceMode" label="Tipo de precio">
          <ChoiceChips
            choices={Object.entries(priceModes).map(([value, text]) => ({
              value: value as keyof typeof priceModes,
              label: text,
            }))}
            name="priceMode"
            onChange={(mode) => {
              setPriceMode(mode);
              clearError('price');
            }}
            value={priceMode}
          />
        </FormField>
      ) : null}
      {intent !== 'SELL' || priceMode !== 'FREE' ? (
        <FormField
          {...field('price')}
          help={
            tutoring ? 'Opcional. Aclará en la descripción si es por hora o por clase.' : undefined
          }
          label="Precio en pesos"
        >
          <div className="relative max-w-xs">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-sans text-base font-extrabold text-foreground"
            >
              $
            </span>
            <input
              {...input('price')}
              className={cn(control, 'pl-8')}
              inputMode="numeric"
              max="2147483647"
              min="1"
              onChange={(event) => set('price')(event.target.value)}
              required={intent === 'SELL' && priceMode === 'FIXED'}
              type="number"
              value={draft.price}
            />
          </div>
        </FormField>
      ) : null}
    </>
  );
  const contact = (
    <>
      <FormField group id="notice-contactMethod" label="Medio de contacto">
        <ChoiceChips
          choices={Object.entries(methods).map(([value, text]) => ({ value, label: text }))}
          name="contactMethod"
          onChange={set('contactMethod')}
          value={draft.contactMethod}
        />
      </FormField>
      <FormField {...field('contactValue')} label="Dato de contacto">
        <Input
          className={control}
          {...input('contactValue')}
          maxLength={254}
          onChange={(event) => set('contactValue')(event.target.value)}
          required
          value={draft.contactValue}
        />
      </FormField>
      <p className="flex items-start gap-2 rounded-xl bg-muted p-3 font-sans text-sm font-medium text-secondary-foreground">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
        Solo se muestra a quien inicia sesión y elige Contactar.
      </p>
    </>
  );
  const publication = (
    <>
      <p className="font-sans text-sm font-medium text-secondary-foreground">
        Tu aviso se publica en Clasificados y dura 30 días. Algunos avisos pasan antes por una
        revisión.
      </p>
      <div>
        <div className="flex flex-wrap items-center gap-x-3 font-sans text-sm font-semibold text-foreground">
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3"
            htmlFor="notice-confirmed"
          >
            <input
              {...input('confirmed')}
              onChange={() => clearError('confirmed')}
              className="size-5 shrink-0 accent-foreground"
              required
              type="checkbox"
            />
            Confirmo que mi aviso cumple las normas.
          </label>
          <Link
            className={cn(
              'inline-flex min-h-11 items-center rounded-sm text-link underline underline-offset-4',
              focusRing,
            )}
            href="/normas"
            target="_blank"
          >
            Leer normas
          </Link>
        </div>
        {errors.confirmed ? (
          <p
            className="mt-1 font-sans text-sm font-bold text-destructive-ink"
            id="notice-confirmed-error"
          >
            {errors.confirmed}
          </p>
        ) : null}
      </div>
      {error ? (
        <p className="font-sans text-sm font-bold text-destructive-ink" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Link className={secondaryAction} href={notice ? noticePath(notice.id) : '/clasificados'}>
          Cancelar
        </Link>
        <button className={primaryAction} disabled={busy} type="submit">
          {busy ? 'Guardando…' : notice ? 'Guardar cambios' : 'Publicar aviso'}
        </button>
      </div>
    </>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
      <form className="grid gap-5" noValidate onSubmit={submit}>
        <Section id="notice-kind" step={1} title="¿Qué querés publicar?">
          <fieldset
            aria-label="¿Qué querés publicar?"
            className="m-0 min-w-0 border-0 p-0"
            disabled={!!notice}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(intents) as Intent[]).map((value) => (
                <label className="block" key={value}>
                  <input
                    aria-label={intents[value]}
                    checked={intent === value}
                    className="peer sr-only"
                    name="intent"
                    onChange={() => chooseIntent(value)}
                    type="radio"
                    value={value}
                  />
                  <span className="flex h-full min-h-11 cursor-pointer flex-col items-start gap-1.5 rounded-xl border-[1.5px] border-foreground bg-card p-4 peer-checked:bg-pastel-blue peer-checked:shadow-[4px_4px_0_var(--foreground)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link peer-disabled:cursor-not-allowed">
                    <IntentChip intent={value} />
                    <span className="font-sans text-sm font-semibold text-secondary-foreground">
                      {intentHints[value]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {notice ? (
            <p className="font-sans text-sm font-medium text-secondary-foreground">
              El tipo de aviso no se puede cambiar al editar.
            </p>
          ) : null}
        </Section>
        {tutoring ? (
          <>
            <Section
              id="notice-teach"
              step={2}
              title={intent === 'OFFER_TUTORING' ? 'Qué enseñás' : 'Con qué necesitás ayuda'}
            >
              {title}
              <SubjectPicker
                disabled={subjectStatus !== 'ready' && !subjectOptions.length}
                error={errors.subjectIds}
                feedback={
                  <CatalogFeedback
                    catalog="materias"
                    retry={retrySubjects}
                    status={subjectStatus}
                  />
                }
                onChange={(ids) => {
                  setSelectedSubjects(ids);
                  clearError('subjectIds');
                }}
                options={subjectOptions}
                selected={selectedSubjects}
              />
            </Section>
            <Section
              hint="Así saben cuándo y dónde coordinar."
              id="notice-when"
              step={3}
              title="Cómo y cuándo"
            >
              <FormField {...field('modality')} group id="notice-modality" label="Modalidad">
                <ChoiceChips
                  choices={Object.entries(modalities).map(([value, text]) => ({
                    value,
                    label: text,
                  }))}
                  describedBy={describedBy('modality')}
                  name="modality"
                  onChange={set('modality')}
                  value={draft.modality}
                />
              </FormField>
              <FormField group id="notice-days" label="Días">
                <ToggleChips
                  onChange={(days) => setSchedule({ ...schedule, days })}
                  selected={schedule.days}
                  values={scheduleDays}
                />
              </FormField>
              <FormField group id="notice-times" label="Franja horaria">
                <ToggleChips
                  onChange={(times) => setSchedule({ ...schedule, times })}
                  selected={schedule.times}
                  values={scheduleTimes}
                />
              </FormField>
              <FormField
                error={errors.schedule}
                help="Opcional. Por ejemplo: de 18 a 20, antes de los parciales."
                htmlFor="notice-schedule-detail"
                id="notice-schedule"
                label="Detalle del horario"
              >
                <Input
                  className={control}
                  aria-describedby={
                    errors.schedule ? 'notice-schedule-error' : 'notice-schedule-help'
                  }
                  aria-invalid={Boolean(errors.schedule)}
                  id="notice-schedule-detail"
                  maxLength={MAX_SCHEDULE}
                  onChange={(event) => {
                    setSchedule({ ...schedule, detail: event.target.value });
                    clearError('schedule');
                  }}
                  value={schedule.detail}
                />
              </FormField>
              <input name="schedule" type="hidden" value={composeSchedule(schedule)} />
              {faculty}
            </Section>
            <Section id="notice-price" step={4} title="Precio orientativo">
              {price}
            </Section>
            <Section id="notice-about" step={5} title="Sobre la tutoría">
              {description}
              <TagField id="notice-tags" onChange={setTags} values={tags} />
            </Section>
            <Section id="notice-publish" step={6} title="Contacto y publicación">
              {contact}
              {publication}
            </Section>
          </>
        ) : (
          <>
            <Section
              hint="Hasta cinco fotos JPG, PNG o WebP de 5 MB. La primera es la portada."
              id="notice-photos"
              step={2}
              title="Fotos"
            >
              <div aria-labelledby="notice-photos-title" role="group">
                <PhotoSlots
                  current={savedPhotos}
                  onAdd={addPhotos}
                  onRemove={removePhoto}
                  photos={photos}
                />
              </div>
              {notice?.photos.length ? (
                <>
                  <p className="font-sans text-sm font-medium text-secondary-foreground">
                    Elegir fotos nuevas reemplaza las actuales.
                  </p>
                  <label className="flex min-h-11 items-center gap-3 font-sans text-sm font-semibold">
                    <input
                      checked={remove}
                      className="size-5 accent-foreground"
                      onChange={(event) => setRemove(event.target.checked)}
                      type="checkbox"
                    />
                    Quitar fotos actuales
                  </label>
                </>
              ) : null}
            </Section>
            <Section id="notice-details" step={3} title="Detalles">
              {title}
              <FormField {...field('category')} group id="notice-category" label="Categoría">
                <ChoiceChips
                  choices={Object.entries(categories)
                    .filter(([value]) => value !== 'ELECTRONICS' || notice?.category === value)
                    .map(([value, label]) => ({ value, label }))}
                  describedBy={describedBy('category')}
                  name="category"
                  onChange={set('category')}
                  value={draft.category}
                />
              </FormField>
              {intent === 'SELL' ? (
                <FormField {...field('condition')} group id="notice-condition" label="Estado">
                  <ChoiceChips
                    choices={conditions.map((value) => ({ value, label: value }))}
                    describedBy={describedBy('condition')}
                    name="condition"
                    onChange={set('condition')}
                    value={draft.condition}
                  />
                </FormField>
              ) : null}
              {description}
              <TagField id="notice-tags" onChange={setTags} values={tags} />
              {faculty}
            </Section>
            <Section id="notice-price" step={4} title="Precio">
              {price}
            </Section>
            <Section id="notice-contact" step={5} title="Entrega y contacto">
              <FormField htmlFor="notice-delivery" id="notice-delivery-field" label="Entrega">
                <Input
                  className={control}
                  id="notice-delivery"
                  maxLength={200}
                  name="delivery"
                  onChange={(event) => set('delivery')(event.target.value)}
                  placeholder="Ej.: en la facultad, de lunes a viernes"
                  value={draft.delivery}
                />
              </FormField>
              {contact}
            </Section>
            <Section id="notice-publish" step={6} title="Publicación">
              {publication}
            </Section>
          </>
        )}
      </form>
      <div className="grid gap-5 lg:sticky lg:top-6">
        <DraftPreview
          detail={previewDetail.filter(Boolean).join(' · ')}
          intent={intent}
          photo={photos[0]?.url || (tutoring ? undefined : savedPhotos[0]?.src)}
          price={intent === 'SELL' && priceMode === 'FREE' ? '' : draft.price}
          subjects={
            tutoring
              ? selectedSubjects
                  .map((id) => subjectOptions.find((option) => option.id === id)?.name)
                  .filter((name): name is string => Boolean(name))
              : []
          }
          title={draft.title}
        />
        <Tips tutoring={tutoring} />
        <p className="flex items-start gap-3 rounded-2xl border-[1.5px] border-foreground bg-pastel-lime p-4 font-sans text-sm font-medium text-foreground">
          <MapPin
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-success-ink"
            strokeWidth={2.2}
          />
          Coordiná encuentros en la facultad o en lugares públicos. DevsProject no interviene en
          pagos.
        </p>
      </div>
    </div>
  );
}
