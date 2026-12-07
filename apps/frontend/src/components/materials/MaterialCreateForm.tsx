'use client';

import { useEffect, useRef, useState } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  ChevronDown,
  GraduationCap,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useFacultyOptions } from '@/lib/use-faculty-options';
import { useUbicacionStore } from '@/stores/ubicacionStore';
import { api } from '@/lib/api';
import { getApiError, getData } from '@/lib/apiHelpers';
import { resourceTypeLabel } from '@/lib/presentation-labels';
import {
  type PublicationOutcome,
  priorReviewReasonText,
  uploadRefusal,
} from '@/lib/publication-outcome';
import type { Subject, SubjectHub } from '@/types/subject';
import { useToast } from '@/components/ui';
import { Breadcrumb, PageTitle, Button } from '@/components/ui/shadcn';
import { materialTypeStyle } from '@/components/subjects/material-type-style';
import { useAccountRestriction } from '@/hooks/useAccountRestriction';
import { RestrictionNotice } from '@/components/moderation/RestrictionNotice';
import styles from './MaterialCreateForm.module.css';
import {
  groupUploadSubjects,
  loadUploadPlacements,
  uploadPlacementFor,
  type UploadPlacement,
} from './material-subject-catalog';

const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'pptx', 'xls', 'txt', 'md', 'jpg', 'png', 'webp'];
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_ACADEMIC_YEAR = new Date().getUTCFullYear() + 1;
const RESOURCE_TYPES = [
  'PARCIAL',
  'FINAL',
  'APUNTE',
  'RESUMEN',
  'TRABAJO_PRACTICO',
  'GUIA_EJERCICIOS',
  'OTRO',
] as const;
const materialSchema = z.object({
  title: z.string().min(3, 'El título debe tener al menos 3 caracteres'),
  description: z.string().optional(),
  subjectId: z.string().min(1, 'Selecciona una materia'),
  resourceType: z.enum(RESOURCE_TYPES, { message: 'Elegí el tipo de recurso' }),
  academicYear: z
    .string()
    .optional()
    .refine(
      (year) =>
        !year ||
        (/^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= MAX_ACADEMIC_YEAR),
      `Ingresá un año entre 1900 y ${MAX_ACADEMIC_YEAR}`,
    ),
  professorId: z.string().optional(),
  shift: z.enum(['', 'MANANA', 'TARDE', 'NOCHE', 'NO_INDICO']).optional(),
});
type SubmissionResult = PublicationOutcome & { material: { id: string } };
type MaterialFormData = z.infer<typeof materialSchema>;

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MaterialCreateForm({
  initialSubjectId,
  embedded = false,
  onRequestClose,
}: { initialSubjectId?: string; embedded?: boolean; onRequestClose?: () => void } = {}) {
  const { faculties, facultyStatus, retryFaculties } = useFacultyOptions();
  const ubicacion = useUbicacionStore((state) => state.ubicacion);
  const [facultyChoice, setFacultyChoice] = useState<string | null>(null);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const initialApplied = useRef(false);
  const { addToast } = useToast();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectsState, setSubjectsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [subjectsAttempt, setSubjectsAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [changingSubject, setChangingSubject] = useState(false);
  const [context, setContext] = useState<SubjectHub | null>(null);
  const [placements, setPlacements] = useState<UploadPlacement[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [rejectedFile, setRejectedFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [refusal, setRefusal] = useState<{ message: string; existingId?: string } | null>(null);
  const { blocked: restricted } = useAccountRestriction();
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MaterialFormData>({ resolver: zodResolver(materialSchema) });
  const { field: subjectField } = useController({ control, name: 'subjectId', defaultValue: '' });
  const selectedSubject = subjects.find((subject) => subject.id === subjectField.value);
  const subjectGroups = groupUploadSubjects(subjects, placements, query);
  const visibleSubjects = subjectGroups.flatMap((group) => group.subjects);
  const subjectContext = context?.id === selectedSubject?.id ? context : null;
  const placement = selectedSubject
    ? uploadPlacementFor(selectedSubject.id, placements)
    : undefined;
  const activeFacultyId =
    facultyChoice ??
    subjectContext?.faculty?.id ??
    placement?.facultyId ??
    (initialSubjectId ? '' : ubicacion?.facultyId) ??
    '';
  const destinationFaculty =
    subjectContext?.faculty?.id === activeFacultyId ? subjectContext.faculty : null;
  const destinationLabel = destinationFaculty
    ? `${destinationFaculty.university.shortName} · ${destinationFaculty.name}`
    : placement?.facultyId === activeFacultyId &&
        placement.universityShortName &&
        placement.facultyName
      ? `${placement.universityShortName} · ${placement.facultyName}`
      : faculties.find((faculty) => faculty.id === activeFacultyId)?.label;
  const currentSubjectsState = loadedScope === activeFacultyId ? subjectsState : 'loading';
  const hubPlacement = subjectContext?.studyPlans?.[0];
  const careerName = placement?.careerName ?? hubPlacement?.studyPlan.career.name;
  const year = placement ? placement.year : hubPlacement?.year;
  const subjectSubtitle = careerName
    ? `${careerName}${year != null ? ` · ${year}° año` : ''}`
    : 'Materia seleccionada';
  const resourceType = useWatch({ control, name: 'resourceType' });
  const {
    icon: FileIcon,
    tone: fileTone,
    iconTone: fileIconTone,
  } = materialTypeStyle(resourceType ?? 'OTRO');

  useEffect(() => {
    let active = true;
    loadUploadPlacements(activeFacultyId || undefined)
      .then((loaded) => {
        if (active) setPlacements(loaded);
      })
      .catch(() => {
        /* Unknown years stay explicitly unclassified. */
      });
    return () => {
      active = false;
    };
  }, [subjectsAttempt, activeFacultyId]);

  useEffect(() => {
    let active = true;
    api
      .get('/subjects', activeFacultyId ? { params: { facultyId: activeFacultyId } } : undefined)
      .then((res) => {
        if (!active) return;
        const loaded = getData<Subject[]>(res);
        setSubjects(loaded);
        setLoadedScope(activeFacultyId);
        setSubjectsState('ready');
        if (
          facultyChoice === null &&
          !initialApplied.current &&
          initialSubjectId &&
          loaded.some((subject) => subject.id === initialSubjectId)
        ) {
          initialApplied.current = true;
          setValue('subjectId', initialSubjectId);
        }
      })
      .catch(() => {
        if (active) {
          setLoadedScope(activeFacultyId);
          setSubjectsState('error');
        }
      });
    return () => {
      active = false;
    };
  }, [initialSubjectId, setValue, subjectsAttempt, activeFacultyId, facultyChoice]);

  useEffect(() => {
    if (!selectedSubject?.code) return;
    let active = true;
    api
      .get(`/subjects/${encodeURIComponent(selectedSubject.code)}`)
      .then((res) => {
        if (active) setContext(getData<SubjectHub>(res));
      })
      .catch(() => {
        /* Optional context must not block a contribution. */
      });
    return () => {
      active = false;
    };
  }, [selectedSubject?.code]);

  const selectFile = (selected: File | null) => {
    setRejectedFile(null);
    setFileError(null);
    setRefusal(null);
    setSubmitError(null);
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = selected.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setFileError(
        `Tipo de archivo no permitido. Extensiones válidas: ${ALLOWED_EXTENSIONS.join(', ')}`,
      );
      setFile(null);
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setRejectedFile(selected);
      setFileError('El archivo supera el tamaño máximo de 25MB');
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const onSubmit = async (data: MaterialFormData) => {
    if (!file) {
      setFileError('Selecciona un archivo para subir');
      return;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', data.title);
      formData.append('subjectId', data.subjectId);
      formData.append('resourceType', data.resourceType);
      for (const key of ['description', 'academicYear', 'professorId', 'shift'] as const) {
        if (data[key]) formData.append(key, data[key]);
      }
      setRefusal(null);
      setSubmitError(null);
      const res = await api.post('/materials', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(getData<SubmissionResult>(res));
    } catch (err) {
      const known = uploadRefusal(err);
      if (known) {
        setRefusal(known);
        return;
      }
      const message = getApiError(err);
      setSubmitError(message);
      addToast(message, 'error');
    }
  };

  const cancelHref = selectedSubject?.code
    ? `/materias/${encodeURIComponent(selectedSubject.code)}`
    : '/universidades';
  if (result) {
    const published = result.outcome === 'PUBLISHED';
    return (
      <div className={embedded ? styles.embedded : `page-container ${styles.page}`}>
        <section className={styles.successCard}>
          <div className={styles.successIcon}>
            {published ? (
              <CheckCircle2 size={48} aria-hidden="true" />
            ) : (
              <Clock size={48} aria-hidden="true" />
            )}
          </div>
          <PageTitle lead={published ? '¡Ya está publicado!' : 'En revisión previa'} />
          <p>
            {published
              ? 'Tu material ya se puede ver y descargar en su materia. Gracias por compartirlo.'
              : priorReviewReasonText[result.reason]}
          </p>
          <div className={styles.successActions}>
            <Button asChild>
              <Link
                href={published ? `/materiales/${result.material.id}` : '/profile/me#mis-envios'}
              >
                {published ? 'Ver el material' : 'Ver mis envíos'}
              </Link>
            </Button>
            <Link href={cancelHref} className={styles.textLink}>
              Volver a la materia
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={embedded ? styles.embedded : `page-container ${styles.page}`}>
      {!embedded && (
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { href: '/universidades', label: 'Materias' },
            ...(selectedSubject?.code ? [{ href: cancelHref, label: selectedSubject.name }] : []),
            { label: 'Subir material' },
          ]}
        />
      )}
      <form
        className={styles.form}
        noValidate
        onSubmit={handleSubmit(onSubmit, () => {
          if (!file) setFileError('Selecciona un archivo para subir');
        })}
      >
        <header className={styles.header}>
          <span className={styles.headerIcon}>
            <ArrowUp size={24} aria-hidden="true" />
          </span>
          <div>
            <PageTitle lead="Subir" accent="material" className={styles.title} />
            <p>Compartí lo que te ayudó a estudiar.</p>
          </div>
          {!embedded && (
            <Link href={cancelHref} className={styles.closeButton} aria-label="Cancelar y volver">
              <X size={20} aria-hidden="true" />
            </Link>
          )}
        </header>
        <RestrictionNotice className="m-4" />
        <fieldset
          className={styles.content}
          disabled={restricted || isSubmitting}
          aria-label="Datos del material"
        >
          <section className={styles.subjects} aria-labelledby="subject-heading">
            <h2 id="subject-heading">1 · ¿De qué materia?</h2>
            <label className={styles.destination}>
              <GraduationCap size={22} aria-hidden="true" />
              <span>
                <strong>
                  {careerName ?? destinationFaculty?.name ?? 'Elegí universidad y facultad'}
                </strong>
                <span>{destinationLabel ?? 'Dónde vas a compartir el material'}</span>
              </span>
              <ChevronDown size={18} aria-hidden="true" />
              <select
                aria-label="Universidad y facultad"
                value={activeFacultyId}
                disabled={facultyStatus !== 'ready'}
                onChange={(event) => {
                  setFacultyChoice(event.target.value);
                  setSubjects([]);
                  setContext(null);
                  setValue('subjectId', '');
                  setValue('professorId', '');
                  setQuery('');
                  setChangingSubject(true);
                }}
              >
                <option value="" disabled>
                  Elegí universidad y facultad
                </option>
                {activeFacultyId &&
                  !faculties.some((faculty) => faculty.id === activeFacultyId) && (
                    <option value={activeFacultyId}>
                      {destinationLabel ?? 'Ubicación seleccionada'}
                    </option>
                  )}
                {faculties.map((faculty) => (
                  <option key={faculty.id} value={faculty.id}>
                    {faculty.label}
                  </option>
                ))}
              </select>
            </label>
            {facultyStatus === 'failed' && (
              <p className={styles.fieldError} role="alert">
                No se pudieron cargar las facultades.{' '}
                <button
                  type="button"
                  className={styles.changeDestinationRetry}
                  onClick={retryFaculties}
                >
                  Reintentar facultades
                </button>
              </p>
            )}
            {selectedSubject && (
              <div className={styles.selectedSubject}>
                {selectedSubject.code && (
                  <span className={styles.code}>{selectedSubject.code}</span>
                )}
                <div>
                  <strong>{selectedSubject.name}</strong>
                  <span>{subjectSubtitle}</span>
                </div>
                <button
                  type="button"
                  className={styles.changeButton}
                  aria-expanded={changingSubject}
                  onClick={() => setChangingSubject(!changingSubject)}
                >
                  {changingSubject ? 'Listo' : 'Cambiar'}
                </button>
              </div>
            )}
            <div
              className={`${styles.subjectPicker} ${selectedSubject && !changingSubject ? styles.collapsed : ''}`}
            >
              <label className={styles.search}>
                <Search size={20} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Buscá la materia"
                  placeholder="Buscá la materia"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div
                className={styles.subjectList}
                role="radiogroup"
                aria-label="Materia *"
                aria-required="true"
                aria-invalid={Boolean(errors.subjectId)}
                aria-describedby={errors.subjectId ? 'subject-error' : undefined}
              >
                {currentSubjectsState === 'loading' && <p role="status">Cargando materias…</p>}
                {currentSubjectsState === 'error' && (
                  <div role="alert">
                    <p>No se pudieron cargar las materias.</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSubjectsState('loading');
                        setSubjectsAttempt((attempt) => attempt + 1);
                      }}
                    >
                      Reintentar
                    </Button>
                  </div>
                )}
                {currentSubjectsState === 'ready' && visibleSubjects.length === 0 && (
                  <p role="status">
                    {subjects.length
                      ? 'No encontramos esa materia. Probá con otro nombre o código.'
                      : 'Todavía no hay materias disponibles.'}
                  </p>
                )}
                {currentSubjectsState === 'ready' &&
                  subjectGroups.map((group, groupIndex) => (
                    <div key={group.key} className={styles.subjectGroup}>
                      {group.careerName &&
                        group.careerName !== subjectGroups[groupIndex - 1]?.careerName && (
                          <h3 className={styles.careerName}>{group.careerName}</h3>
                        )}
                      <h4 className={styles.yearHeading}>{group.label}</h4>
                      {group.subjects.map((subject) => (
                        <label key={subject.id} className={styles.subjectOption}>
                          <input
                            type="radio"
                            name="subjectId"
                            aria-label={subject.name}
                            value={subject.id}
                            checked={subjectField.value === subject.id}
                            onBlur={subjectField.onBlur}
                            onChange={() => {
                              subjectField.onChange(subject.id);
                              setValue('professorId', '');
                              setChangingSubject(true);
                            }}
                            ref={
                              subjectField.value === subject.id ||
                              (!subjectField.value && subject.id === visibleSubjects[0]?.id)
                                ? subjectField.ref
                                : undefined
                            }
                          />
                          {subject.code && <span className={styles.code}>{subject.code}</span>}
                          <span>{subject.name}</span>
                        </label>
                      ))}
                    </div>
                  ))}
              </div>
            </div>
            {errors.subjectId && (
              <p className={styles.fieldError} id="subject-error">
                {errors.subjectId.message}
              </p>
            )}
          </section>
          <section className={styles.material} aria-labelledby="file-heading">
            <div className={styles.sectionHeading}>
              <h2 id="file-heading">2 · Tu archivo</h2>
              <span>Un archivo por material · hasta 25 MB</span>
            </div>
            <div
              className={`${styles.dropzone} ${file ? styles.hasFile : ''} ${dragging ? styles.dragging : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (!restricted && !isSubmitting) selectFile(event.dataTransfer.files[0] ?? null);
              }}
            >
              <Image
                src="/assets/ilustraciones/gato-cargando.webp"
                width={330}
                height={311}
                alt=""
                className={styles.cat}
              />
              <div>
                <strong>{file ? '¿Querés cambiar el archivo?' : 'Arrastrá tu archivo acá'}</strong>
                <p>PDF, Word, PowerPoint, Excel, texto o imágenes.</p>
              </div>
              <label className={styles.fileButton}>
                <Upload size={16} aria-hidden="true" />
                {file ? 'Cambiar archivo' : 'Elegir archivo'}
                <input
                  type="file"
                  aria-label="Arrastrá tu archivo o hacé clic"
                  accept={ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(',')}
                  onChange={(event) => {
                    selectFile(event.target.files?.[0] ?? null);
                    event.target.value = '';
                  }}
                  aria-invalid={Boolean(fileError)}
                  aria-describedby={fileError ? 'file-error' : undefined}
                />
              </label>
            </div>
            {fileError && (
              <div
                id="file-error"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-[1.5px] border-danger bg-pastel-orange p-4 text-sm text-danger"
                role="alert"
              >
                <div>
                  {rejectedFile ? (
                    <p className="mb-2 font-bold">
                      {rejectedFile.name} · {formatFileSize(rejectedFile.size)}
                    </p>
                  ) : null}
                  <p>{fileError}</p>
                </div>
                {rejectedFile ? (
                  <button
                    type="button"
                    onClick={() => selectFile(null)}
                    aria-label="Quitar archivo rechazado"
                    className="min-h-11 rounded-md border-[1.5px] border-danger bg-card px-4 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Quitar
                  </button>
                ) : null}
              </div>
            )}
            <div className={styles.details}>
              {file && (
                <div className={styles.fileSelected}>
                  <span
                    data-slot="upload-file-icon"
                    className={`${styles.fileTypeIcon} ${fileTone}`}
                  >
                    <FileIcon size={24} className={fileIconTone} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{file.name}</strong>
                    <span>
                      {file.name.split('.').pop()?.toUpperCase()} · {formatFileSize(file.size)}
                    </span>
                  </div>
                  <span className={styles.ready}>
                    <Check size={16} aria-hidden="true" /> Listo
                  </span>
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => selectFile(null)}
                    aria-label="Quitar archivo"
                  >
                    <X size={20} aria-hidden="true" />
                  </button>
                </div>
              )}
              <fieldset
                className={styles.typeField}
                aria-describedby={errors.resourceType ? 'type-error' : undefined}
              >
                <legend>
                  Tipo de material <span>Obligatorio</span>
                </legend>
                <div className={styles.typeChoices}>
                  {RESOURCE_TYPES.map((type) => {
                    const { icon: Icon, tone, iconTone } = materialTypeStyle(type);
                    return (
                      <label key={type} className={`${styles.typeChoice} ${tone}`}>
                        <input type="radio" value={type} {...register('resourceType')} />
                        <Icon size={16} className={iconTone} aria-hidden="true" />
                        <span>{resourceTypeLabel(type)}</span>
                        <Check size={16} aria-hidden="true" className={styles.selectedCheck} />
                      </label>
                    );
                  })}
                </div>
                {errors.resourceType && (
                  <p className={styles.fieldError} id="type-error">
                    {errors.resourceType.message}
                  </p>
                )}
              </fieldset>
              <div className={styles.field}>
                <label htmlFor="material-title">
                  Título <span>Obligatorio</span>
                </label>
                <input
                  id="material-title"
                  placeholder="Ej.: Parcial 1 resuelto"
                  {...register('title')}
                  aria-label="Título"
                  aria-required="true"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'title-error' : undefined}
                />
                {errors.title && (
                  <p className={styles.fieldError} id="title-error">
                    {errors.title.message}
                  </p>
                )}
              </div>
              <div className={styles.academicContext}>
                <div className={styles.field}>
                  <label htmlFor="material-year">
                    Ciclo lectivo <span>Opcional</span>
                  </label>
                  <input
                    type="number"
                    id="material-year"
                    placeholder="Sin indicar"
                    min={1900}
                    max={MAX_ACADEMIC_YEAR}
                    {...register('academicYear')}
                    aria-invalid={Boolean(errors.academicYear)}
                    aria-describedby={errors.academicYear ? 'year-error' : undefined}
                  />
                  {errors.academicYear && (
                    <p id="year-error" className={styles.fieldError}>
                      {errors.academicYear.message}
                    </p>
                  )}
                </div>
                <div className={styles.field}>
                  <label htmlFor="material-professor">
                    Profesor/a <span>Opcional</span>
                  </label>
                  <select
                    id="material-professor"
                    {...register('professorId')}
                    disabled={!subjectContext?.professors?.length}
                  >
                    <option value="">Sin indicar</option>
                    {subjectContext?.professors?.map(({ professor }) => (
                      <option key={professor.id} value={professor.id}>
                        {professor.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="material-shift">
                    Turno <span>Opcional</span>
                  </label>
                  <select id="material-shift" {...register('shift')}>
                    <option value="">Sin indicar</option>
                    <option value="MANANA">Mañana</option>
                    <option value="TARDE">Tarde</option>
                    <option value="NOCHE">Noche</option>
                    <option value="NO_INDICO">Prefiero no indicar</option>
                  </select>
                </div>
              </div>
              <div className={styles.field}>
                <label htmlFor="material-description">
                  Descripción <span>Opcional</span>
                </label>
                <textarea
                  id="material-description"
                  placeholder="Contá qué temas incluye o qué conviene tener en cuenta."
                  rows={3}
                  {...register('description')}
                />
              </div>
            </div>
            {embedded && (
              <p className={styles.mobileGuidance}>
                Se publica al instante; no garantiza corrección académica. Ver las{' '}
                <Link href="/normas" className={styles.textLink}>
                  Normas de la comunidad
                </Link>
                .
              </p>
            )}
            {refusal && (
              <div className={styles.fieldError} role="alert">
                {refusal.message}{' '}
                {refusal.existingId && (
                  <Link className={styles.textLink} href={`/materiales/${refusal.existingId}`}>
                    Ver el que ya está
                  </Link>
                )}
              </div>
            )}
            {submitError && (
              <p className={styles.fieldError} role="alert">
                {submitError}
              </p>
            )}
          </section>
        </fieldset>
        <footer className={styles.formActions}>
          <p>
            Se publica al instante; no garantiza corrección académica. Ver las{' '}
            <Link href="/normas" className={styles.textLink}>
              Normas de la comunidad
            </Link>
            .
          </p>
          <div>
            {onRequestClose ? (
              <button type="button" className={styles.cancelButton} onClick={onRequestClose}>
                Cancelar
              </button>
            ) : (
              <Link href={cancelHref} className={styles.cancelButton}>
                Cancelar
              </Link>
            )}
            <Button
              type="submit"
              variant="primary"
              aria-busy={isSubmitting}
              disabled={restricted || isSubmitting}
            >
              <Check size={18} aria-hidden="true" />
              {isSubmitting ? 'Publicando…' : 'Publicar material'}
            </Button>
            <span className={styles.mobilePublishHint}>Publicación inmediata</span>
          </div>
        </footer>
      </form>
    </div>
  );
}
