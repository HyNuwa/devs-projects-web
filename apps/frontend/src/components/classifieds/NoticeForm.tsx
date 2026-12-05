'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useFacultyOptions } from '@/components/events/event-page-parts';
import { FormField } from '@/components/experiences/forms/FormSection';
import { Button, Input, LoadingState } from '@/components/ui/shadcn';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { getApiError } from '@/lib/apiHelpers';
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
import { useAuthStore } from '@/stores/authStore';
import { CatalogFeedback } from './CatalogFeedback';
import { useClassifiedSubjects } from './ClassifiedsListing';

const control = 'min-h-11 rounded-md border border-input bg-background px-3 py-2';
const label = 'grid gap-1 text-sm font-semibold';
const options = (values: Record<string, string>) =>
  Object.entries(values).map(([value, text]) => (
    <option key={value} value={value}>
      {text}
    </option>
  ));

type NoticeFieldName =
  | 'title'
  | 'description'
  | 'facultyId'
  | 'category'
  | 'condition'
  | 'subjectIds'
  | 'modality'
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
    if (!subjects.length) errors.subjectIds = 'Elegí al menos una materia.';
    else if (subjects.length > 10) errors.subjectIds = 'Elegí hasta diez materias.';
    if (intent === 'OFFER_TUTORING' && !text('modality')) errors.modality = 'Elegí una modalidad.';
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
    <main className="mx-auto grid w-full max-w-3xl gap-6 px-5 py-8">
      <Link className="font-semibold text-link" href="/clasificados">
        ← Clasificados
      </Link>
      <h1 className="text-4xl font-extrabold">{id ? 'Editar aviso' : 'Publicar aviso'}</h1>
      {loading ? (
        <LoadingState />
      ) : !viewer ? (
        <Button asChild>
          <Link href={loginHrefForReturnPath(route)}>Ingresá para continuar</Link>
        </Button>
      ) : !id ? (
        <NoticeFields key={viewer} />
      ) : failed === viewer ? (
        <p role="alert">Aviso no disponible.</p>
      ) : editable?.viewer === viewer ? (
        <NoticeFields key={`${id}:${viewer}`} notice={editable.notice} />
      ) : (
        <LoadingState heading="Cargando aviso…" />
      )}
    </main>
  );
}

function NoticeFields({ notice }: { notice?: EditableNotice }) {
  const router = useRouter();
  const { faculties, retryFaculties } = useFacultyOptions();
  const [intent, setIntent] = useState<Intent>(notice?.intent ?? 'SELL');
  const tutoring = tutoringIntent(intent);
  const { subjects, subjectStatus, retrySubjects } = useClassifiedSubjects(tutoring);
  const [priceMode, setPriceMode] = useState(notice?.priceMode ?? 'FIXED');
  const [files, setFiles] = useState<File[]>([]);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<NoticeErrors>({});
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);
  const subjectOptions = [
    ...(notice?.subjects
      .map(({ subject }) => ({ ...subject, code: null }))
      .filter(({ id }) => !subjects.some((subject) => subject.id === id)) ?? []),
    ...subjects,
  ];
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
    if (files.length > 5 || files.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Elegí hasta cinco fotos de 5 MB cada una.');
      return;
    }
    const fields: Record<string, unknown> = { intent, confirmed: form.get('confirmed') === 'on' };
    for (const [key, value] of form.entries()) {
      if (typeof value !== 'string' || !value.trim() || ['confirmed', 'subjectIds'].includes(key))
        continue;
      fields[key] = key === 'price' ? Number(value) : value.trim();
    }
    if (tutoring) fields.subjectIds = form.getAll('subjectIds');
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
      <div className="grid gap-3 rounded-xl border border-line bg-card p-5">
        <p role="status">{outcome}</p>
        <Link className="font-semibold text-link" href="/profile/me">
          Ir a Mi perfil
        </Link>
      </div>
    );

  return (
    <form
      noValidate
      onSubmit={submit}
      className="grid gap-4 rounded-2xl border border-line bg-card p-5 sm:p-7"
    >
      <label className={label}>
        ¿Qué querés publicar?
        <select
          className={control}
          value={intent}
          disabled={!!notice}
          onChange={(event) => {
            setIntent(event.target.value as Intent);
            setFiles([]);
          }}
        >
          {options(intents)}
        </select>
      </label>
      <FormField {...field('title')} label="Título">
        <Input {...input('title')} defaultValue={notice?.title} required maxLength={120} />
      </FormField>
      <FormField {...field('description')} label="Descripción" className="grid">
        <textarea
          {...input('description')}
          className={control}
          rows={5}
          defaultValue={notice?.description}
          required
          maxLength={2000}
        />
      </FormField>
      <FormField {...field('facultyId')} label="Facultad" className="grid">
        <select
          {...input('facultyId')}
          className={control}
          defaultValue={notice?.facultyId ?? ''}
          required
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
        <Button variant="outline" type="button" onClick={retryFaculties}>
          Volver a cargar facultades
        </Button>
      ) : null}
      {tutoring ? (
        <div key="tutoring" className="grid gap-4">
          <FormField {...field('subjectIds')} label="Materias" className="grid">
            <select
              {...input('subjectIds')}
              className={control}
              defaultValue={notice?.subjects.map(({ subject }) => subject.id)}
              disabled={subjectStatus !== 'ready' && !subjectOptions.length}
              required
              multiple
            >
              {subjectOptions.map(({ id, name, code }) => (
                <option key={id} value={id}>
                  {name}
                  {code ? ` · ${code}` : ''}
                </option>
              ))}
            </select>
            <CatalogFeedback catalog="materias" status={subjectStatus} retry={retrySubjects} />
          </FormField>
          <FormField {...field('modality')} label="Modalidad" className="grid">
            <select
              {...input('modality')}
              className={control}
              defaultValue={notice?.modality ?? ''}
              required={intent === 'OFFER_TUTORING'}
            >
              <option value="">Elegí una modalidad</option>
              {options(modalities)}
            </select>
          </FormField>
          <label className={label}>
            Disponibilidad
            <Input name="schedule" defaultValue={notice?.schedule ?? ''} maxLength={200} />
          </label>
        </div>
      ) : (
        <div key="items" className="grid gap-4">
          <FormField {...field('category')} label="Categoría" className="grid">
            <select
              {...input('category')}
              className={control}
              defaultValue={notice?.category ?? ''}
              required
            >
              <option value="">Elegí una categoría</option>
              {options(categories)}
            </select>
          </FormField>
          {intent === 'SELL' ? (
            <>
              <FormField {...field('condition')} label="Estado">
                <Input
                  {...input('condition')}
                  defaultValue={notice?.condition ?? ''}
                  required
                  maxLength={80}
                />
              </FormField>
              <label className={label}>
                Tipo de precio
                <select
                  className={control}
                  name="priceMode"
                  value={priceMode}
                  onChange={(event) => setPriceMode(event.target.value as keyof typeof priceModes)}
                >
                  {options(priceModes)}
                </select>
              </label>
            </>
          ) : null}
          <label className={label}>
            Entrega
            <Input name="delivery" defaultValue={notice?.delivery ?? ''} maxLength={200} />
          </label>
          {notice?.photos.length && !remove && !files.length ? (
            <div className="flex flex-wrap gap-2">
              {notice.photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={photo.id}
                  src={noticePhoto(notice.id, photo.id)}
                  alt={`Foto ${photo.position + 1} actual`}
                  className="size-20 rounded-md object-cover"
                />
              ))}
            </div>
          ) : null}
          <label className={label}>
            Fotos
            <Input
              key={intent}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Hasta cinco fotos JPG, PNG o WebP. La primera es la portada. Elegir fotos nuevas
            reemplaza las anteriores.
          </p>
          {notice?.photos.length ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={remove}
                onChange={(event) => setRemove(event.target.checked)}
              />{' '}
              Quitar fotos actuales
            </label>
          ) : null}
        </div>
      )}
      {intent !== 'SELL' || priceMode !== 'FREE' ? (
        <FormField {...field('price')} label="Precio en pesos">
          <Input
            {...input('price')}
            type="number"
            min="1"
            max="2147483647"
            defaultValue={notice?.price ?? ''}
            required={intent === 'SELL' && priceMode === 'FIXED'}
          />
        </FormField>
      ) : null}
      <label className={label}>
        Medio de contacto
        <select
          className={control}
          name="contactMethod"
          defaultValue={notice?.contactMethod ?? 'EMAIL'}
        >
          {options(methods)}
        </select>
      </label>
      <FormField {...field('contactValue')} label="Dato de contacto">
        <Input
          {...input('contactValue')}
          defaultValue={notice?.contactValue}
          maxLength={254}
          required
        />
      </FormField>
      <p className="text-sm text-muted-foreground">
        Solo se muestra a quien inicia sesión y elige Contactar.
      </p>
      <div className="flex items-start gap-2 text-sm">
        <input {...input('confirmed')} type="checkbox" required />
        <label htmlFor="notice-confirmed">Confirmo que mi aviso cumple las normas.</label>{' '}
        <Link href="/normas" target="_blank" className="text-link underline">
          Leer normas
        </Link>
      </div>
      {errors.confirmed ? (
        <p id="notice-confirmed-error" className="text-sm font-bold text-destructive-ink">
          {errors.confirmed}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-destructive-ink">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy}>
        {busy ? 'Guardando…' : notice ? 'Guardar cambios' : 'Publicar aviso'}
      </Button>
    </form>
  );
}
