'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Check, GraduationCap, LockKeyhole } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Illustration } from '@/components/home/home-ui';
import { Button, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { safeReturnPath } from '@/lib/auth-return-path';
import type { CareerPage, CareerOptativa } from '@/lib/catalog-client';
import { getOnboardingCareer, saveAcademicSetup } from '@/lib/onboarding-client';
import { getInstitutions, type InstitutionTree } from '@/lib/study-plans-client';
import { useAuthStore } from '@/stores/authStore';
import styles from './OnboardingPage.module.css';

type Remote<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };
type Choice = { universityId: string; facultyId: string; careerId: string };
type SubjectChoice = CareerOptativa & { year?: number };

const onlyId = (options: { id: string }[]) => (options.length === 1 ? options[0].id : '');

function initialChoice(tree: InstitutionTree): Choice {
  const universityId = onlyId(tree);
  const faculties = tree.find((entry) => entry.id === universityId)?.faculties ?? [];
  return { universityId, facultyId: onlyId(faculties), careerId: '' };
}

export function OnboardingPage({ returnPath }: { returnPath: string }) {
  const userId = useAuthStore((state) => state.user?.id);
  return (
    <AuthGuard>
      <CatalogSetup key={userId} returnPath={safeReturnPath(returnPath)} />
    </AuthGuard>
  );
}

function CatalogSetup({ returnPath }: { returnPath: string }) {
  const [catalog, setCatalog] = useState<Remote<InstitutionTree>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<Choice>({ universityId: '', facultyId: '', careerId: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void getInstitutions().then(
      (data) => {
        if (!active) return;
        setCatalog({ status: 'ready', data });
        setChoice(initialChoice(data));
      },
      () => {
        if (active) setCatalog({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const tree = catalog.status === 'ready' ? catalog.data : [];
  const university = tree.find((entry) => entry.id === choice.universityId);
  const faculty = university?.faculties.find((entry) => entry.id === choice.facultyId);
  const career = faculty?.careers.find((entry) => entry.id === choice.careerId);

  return (
    <div className={styles.page}>
      <div className={styles.topline}>
        <p>
          <Check aria-hidden="true" size={16} /> Tu cuenta <span aria-hidden="true">/</span>{' '}
          <strong>Tus estudios</strong>
        </p>
        {saving ? (
          <span role="status">Guardando tu selección…</span>
        ) : (
          <Link href={returnPath}>Completar después</Link>
        )}
      </div>
      <div className={styles.intro}>
        <h1>
          ¿Qué <span>estudiás</span>?
        </h1>
        <p>
          Elegí tu carrera y sumá las materias que te interesan a tu mochila. Es opcional y lo podés
          cambiar después.
        </p>
      </div>
      {catalog.status === 'loading' ? <LoadingState heading="Cargando el catálogo" /> : null}
      {catalog.status === 'error' ? (
        <ErrorState
          heading="No pudimos cargar el catálogo"
          action={
            <Button
              variant="outline"
              onClick={() => {
                setCatalog({ status: 'loading' });
                setAttempt((n) => n + 1);
              }}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {catalog.status === 'ready' ? (
        <div className={styles.layout}>
          <div className={styles.form}>
            <section className={styles.section} aria-labelledby="institution-title">
              <h2 id="institution-title">
                <span>1</span> Tu facultad
              </h2>
              <div className={styles.institutions}>
                <label htmlFor="onboarding-university">
                  Universidad
                  <select
                    id="onboarding-university"
                    value={choice.universityId}
                    disabled={saving}
                    onChange={(event) => {
                      const next = tree.find((entry) => entry.id === event.target.value);
                      setChoice({
                        universityId: event.target.value,
                        facultyId: onlyId(next?.faculties ?? []),
                        careerId: '',
                      });
                    }}
                  >
                    <option value="">Elegí una universidad</option>
                    {tree.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="onboarding-faculty">
                  Facultad
                  <select
                    id="onboarding-faculty"
                    value={choice.facultyId}
                    disabled={saving || !university}
                    onChange={(event) =>
                      setChoice({ ...choice, facultyId: event.target.value, careerId: '' })
                    }
                  >
                    <option value="">Elegí una facultad</option>
                    {university?.faculties.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {!tree.length ? (
                <p className={styles.hint}>
                  Todavía no hay instituciones publicadas. Podés completar esto después.
                </p>
              ) : null}
            </section>
            <section className={styles.section} aria-labelledby="career-title">
              <h2 id="career-title">
                <span>2</span> Tu carrera
              </h2>
              {faculty ? (
                faculty.careers.length ? (
                  <fieldset className={styles.careers} disabled={saving}>
                    <legend className="sr-only">Elegí tu carrera</legend>
                    {faculty.careers.map((entry) => (
                      <label key={entry.id} className={styles.career}>
                        <input
                          type="radio"
                          aria-label={entry.name}
                          name="career"
                          value={entry.id}
                          checked={choice.careerId === entry.id}
                          onChange={() => setChoice({ ...choice, careerId: entry.id })}
                        />
                        <span className={styles.careerIcon}>
                          <GraduationCap aria-hidden="true" size={23} />
                        </span>
                        <strong>{entry.name}</strong>
                        <span className={styles.careerCode}>{entry.code}</span>
                      </label>
                    ))}
                  </fieldset>
                ) : (
                  <p className={styles.hint}>
                    Todavía no hay carreras publicadas en esta facultad.
                  </p>
                )
              ) : (
                <p className={styles.hint}>
                  Elegí tu universidad y facultad para ver sus carreras.
                </p>
              )}
            </section>
            <CareerSetup
              key={career?.id ?? 'none'}
              career={career}
              university={university}
              faculty={faculty}
              returnPath={returnPath}
              saving={saving}
              setSaving={setSaving}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CareerSetup({
  career,
  university,
  faculty,
  returnPath,
  saving,
  setSaving,
}: {
  career: { id: string; name: string; code: string } | undefined;
  university: { shortName: string } | undefined;
  faculty: { shortName: string } | undefined;
  returnPath: string;
  saving: boolean;
  setSaving: (saving: boolean) => void;
}) {
  const router = useRouter();
  const [read, setRead] = useState<Remote<CareerPage | null>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState<number | 'all'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const universityCode = university?.shortName;
  const facultyCode = faculty?.shortName;
  const careerCode = career?.code;

  useEffect(() => {
    if (!universityCode || !facultyCode || !careerCode) return;
    let active = true;
    void getOnboardingCareer(universityCode, facultyCode, careerCode).then(
      (data) => {
        if (active) setRead({ status: 'ready', data });
      },
      () => {
        if (active) setRead({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [universityCode, facultyCode, careerCode, attempt]);

  const data = read.status === 'ready' ? read.data : null;
  const subjects: SubjectChoice[] = data ? [...data.subjects, ...data.optativas] : [];
  const years = [...new Set(data?.subjects.map((subject) => subject.year) ?? [])].sort(
    (a, b) => a - b,
  );
  const visible = subjects.filter((subject) => year === 'all' || subject.year === year);
  const preview = subjects.filter((subject) => selected.includes(subject.id));

  async function save() {
    if (!career || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveAcademicSetup(career.id, selected);
      router.push(returnPath);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'No pudimos guardar tu selección. Probá de nuevo.',
      );
      setSaving(false);
    }
  }

  return (
    <>
      <section className={styles.section} aria-labelledby="subjects-title">
        <div className={styles.sectionHeading}>
          <h2 id="subjects-title">
            <span>3</span> Tus materias
          </h2>
          <span className={styles.optional}>Opcional</span>
        </div>
        <p className={styles.hint}>
          Elegí cuáles querés seguir. Las que ya seguís no se modifican.
        </p>
        {!career ? (
          <p className={styles.placeholder}>Primero elegí tu carrera.</p>
        ) : read.status === 'loading' ? (
          <LoadingState heading="Cargando las materias" />
        ) : read.status === 'error' || !data ? (
          <ErrorState
            heading="No pudimos cargar las materias"
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setRead({ status: 'loading' });
                  setAttempt((n) => n + 1);
                }}
              >
                Reintentar
              </Button>
            }
          />
        ) : subjects.length ? (
          <>
            <div className={styles.years} role="group" aria-label="Filtrar materias por año">
              <Button
                variant="outline"
                aria-pressed={year === 'all'}
                disabled={saving}
                onClick={() => setYear('all')}
              >
                Todos los años
              </Button>
              {years.map((value) => (
                <Button
                  key={value}
                  variant="outline"
                  aria-pressed={year === value}
                  disabled={saving}
                  onClick={() => setYear(value)}
                >
                  {value}.º año
                </Button>
              ))}
            </div>
            <p className={styles.filterHelp}>
              El año solo filtra esta lista; no se guarda en tu perfil.
            </p>
            <fieldset className={styles.subjects} disabled={saving}>
              <legend className="sr-only">Materias para seguir</legend>
              {visible.map((subject) => (
                <label className={styles.subject} key={subject.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(subject.id)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, subject.id]
                          : selected.filter((id) => id !== subject.id),
                      )
                    }
                  />
                  <span>
                    <strong>{subject.name}</strong>
                    <span>
                      {subject.code ? `${subject.code} · ` : ''}
                      {subject.year ? `${subject.year}.º año` : 'Optativa'}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          </>
        ) : (
          <p className={styles.placeholder}>
            Esta carrera todavía no tiene materias cargadas. Podés guardar tu carrera igual.
          </p>
        )}
      </section>
      <div className={styles.actions}>
        <p>
          <LockKeyhole size={15} aria-hidden="true" /> Tus elecciones son privadas.
        </p>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <Button onClick={() => void save()} disabled={!career || saving}>
          {saving ? 'Guardando…' : 'Guardar y entrar'} <ArrowRight aria-hidden="true" size={17} />
        </Button>
        <Link
          className={styles.settingsLink}
          href="/mi-espacio/configuracion#mi-carrera"
          aria-disabled={saving}
          tabIndex={saving ? -1 : undefined}
          onClick={(event) => {
            if (saving) event.preventDefault();
          }}
        >
          Gestionar mis carreras
        </Link>
      </div>
      <aside className={styles.preview} aria-label="Tu selección">
        <div className={styles.previewHeading}>
          <BookOpen aria-hidden="true" size={17} /> TU SELECCIÓN
        </div>
        <div className={styles.previewCard}>
          <h2>Tu mochila empieza acá</h2>
          {career ? <p className={styles.previewCareer}>{career.name}</p> : null}
          {preview.length ? (
            <ul>
              {preview.map((subject) => (
                <li key={subject.id}>
                  <span className={styles.subjectCode}>
                    {subject.code ?? <BookOpen aria-hidden="true" size={16} />}
                  </span>
                  <div>
                    <strong>{subject.name}</strong>
                    <span>
                      {subject.materialCount} {subject.materialCount === 1 ? 'recurso' : 'recursos'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.hint}>
              Las materias que elijas van a aparecer acá. Podés sumar más cuando quieras.
            </p>
          )}
        </div>
        <div className={styles.mascotCard}>
          <h3>Volvé a lo que te sirve.</h3>
          <p>Encontrá las materias que seguís y sus novedades en tu mochila.</p>
          <Illustration name="gatoChecklist" className={styles.mascot} sizes="140px" />
        </div>
        <p className={styles.privacy}>
          <LockKeyhole aria-hidden="true" size={15} /> Solo vos ves tus carreras y las materias que
          seguís.
        </p>
      </aside>
    </>
  );
}
