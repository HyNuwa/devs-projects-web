'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  Landmark,
  Search,
} from 'lucide-react';

import { focusRing } from '@/components/home/home-ui';
import { cn } from '@/components/ui/shadcn/utils';
import { browsePath, type UniversityCard } from '@/lib/catalog-client';
import { firstCareerCursando } from '@/lib/study-plans-client';
import { useUbicacionStore } from '@/stores/ubicacionStore';

import {
  AskCard,
  BrowseHero,
  BrowseSectionHeader,
  BrowseShell,
  CardAction,
  cardClassName,
  count,
  Eyebrow,
  Fact,
  Initials,
  Tile,
  tile,
} from './BrowseShell';

const steps = [
  { label: 'Universidad', hint: 'Tu casa de estudios', icon: Landmark },
  { label: 'Facultad o escuela', hint: 'La unidad académica', icon: Building2 },
  { label: 'Carrera', hint: 'Sus materias, año por año', icon: GraduationCap },
  { label: 'Materia', hint: 'Parciales, apuntes y experiencias', icon: BookOpen },
] as const;

/** Step 1: every loaded universidad, the viewer's ubicación first. */
export function UniversitiesView({ universities }: { universities: UniversityCard[] }) {
  const ubicacion = useUbicacionStore((state) => state.ubicacion);
  const myCareers = useUbicacionStore((state) => state.myCareers);
  const mine = firstCareerCursando(myCareers);

  // The server orders by name; the ubicación's universidad moves to the top.
  const ordered = useMemo(() => {
    const first = universities.filter((u) => u.id === ubicacion?.universityId);
    return [...first, ...universities.filter((u) => u.id !== ubicacion?.universityId)];
  }, [universities, ubicacion?.universityId]);

  return (
    <BrowseShell trail={[{ label: 'Universidades' }]}>
      <BrowseHero
        art="heroUniversidades"
        description="Encontrá tu facultad, tu carrera y cada materia con sus parciales, apuntes y experiencias de quienes ya la cursaron."
        eyebrow={<Eyebrow>Explorar materias</Eyebrow>}
        note="¿por dónde empezás?"
        title={{ lead: 'Elegí tu', accent: 'universidad' }}
      >
        <form action="/buscar" className="relative mt-6 max-w-[35rem]" role="search">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-secondary-foreground"
            strokeWidth={2.1}
          />
          <input
            aria-label="Buscá un parcial, apunte o materia"
            className="min-h-[54px] w-full rounded-[14px] border-2 border-foreground bg-card pl-12 pr-[104px] text-[0.9375rem] font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring sm:pr-[112px]"
            maxLength={120}
            name="q"
            placeholder="Buscá un parcial, apunte o materia…"
            type="search"
          />
          <button
            className={cn(
              'absolute bottom-[5px] right-[5px] top-[5px] rounded-[9px] bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-link sm:px-6',
              focusRing,
            )}
            type="submit"
          >
            Buscar
          </button>
        </form>
        {mine ? (
          <Link
            className={cn(
              'mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-extrabold text-background',
              focusRing,
            )}
            href={browsePath.career(
              mine.university.shortName,
              mine.faculty.shortName,
              mine.career.code,
            )}
          >
            Tu carrera: {mine.career.name}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        ) : null}
      </BrowseHero>

      <ol
        aria-label="Los pasos hasta tu materia"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {steps.map(({ label, hint, icon: Icon }, index) => (
          <li
            className="relative flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-card px-3.5 py-3"
            key={label}
          >
            <Tile className="size-10 rounded-[14px]" tone={tile(index)}>
              <Icon className="size-5" strokeWidth={2} />
            </Tile>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                Paso {index + 1}
              </p>
              <p className="text-[0.9375rem] font-extrabold tracking-[-0.02em]">{label}</p>
              <p className="text-xs font-medium text-muted-foreground">{hint}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="universidades-titulo" className="grid gap-5">
        <BrowseSectionHeader
          eyebrow="Universidades"
          id="universidades-titulo"
          subtitle="Elegí la tuya para ver sus facultades y escuelas."
          title="Universidades en DevsProject"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ul aria-label="Universidades" className="contents" role="list">
            {ordered.map((university, index) => {
              const featured = university.id === ubicacion?.universityId;
              const filled = university.materialCount > 0;
              const action = (
                <CardAction filled={filled} href={browsePath.university(university.shortName)}>
                  Ver facultades
                </CardAction>
              );
              if (featured) {
                return (
                  <li
                    className={cn(cardClassName, 'gap-5 p-5 sm:col-span-2 sm:flex-row sm:p-6')}
                    key={university.id}
                  >
                    <Tile className="size-20 text-2xl sm:size-[5.5rem]" tone={tile(0)}>
                      {university.shortName}
                    </Tile>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="w-fit rounded-[7px] bg-pastel-pink px-2.5 py-1 text-xs font-extrabold text-[var(--dp-red-ink)]">
                        Tu ubicación
                      </p>
                      <h3 className="text-balance mt-3 break-words text-2xl font-extrabold leading-tight tracking-[-0.035em]">
                        {university.name}
                      </h3>
                      <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
                        <div>
                          <dt className="sr-only">Facultades</dt>
                          <dd className="text-2xl font-extrabold tracking-[-0.03em]">
                            {university.facultyCount.toLocaleString('es-AR')}
                          </dd>
                          <dd className="text-xs font-semibold text-muted-foreground">
                            {university.facultyCount === 1 ? 'facultad' : 'facultades'}
                          </dd>
                        </div>
                        <div>
                          <dt className="sr-only">Materiales</dt>
                          <dd className="text-2xl font-extrabold tracking-[-0.03em]">
                            {university.materialCount.toLocaleString('es-AR')}
                          </dd>
                          <dd className="text-xs font-semibold text-muted-foreground">
                            {university.materialCount === 1 ? 'material' : 'materiales'}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-5">{action}</div>
                    </div>
                  </li>
                );
              }
              return (
                <li className={cardClassName} key={university.id}>
                  <Tile tone={tile(index + 1)}>
                    <Initials>{university.shortName}</Initials>
                  </Tile>
                  <h3 className="text-balance mt-4 break-words text-lg font-extrabold leading-tight tracking-[-0.025em]">
                    {university.name}
                  </h3>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                    <Fact icon={<Building2 />}>
                      {count(university.facultyCount, 'facultad', 'facultades')}
                    </Fact>
                    <Fact icon={<FileText />}>
                      {count(university.materialCount, 'material', 'materiales')}
                    </Fact>
                  </p>
                  <div className="mt-auto pt-4">{action}</div>
                </li>
              );
            })}
          </ul>
          <AskCard
            art="gatoCargando"
            eyebrow="Sumá la tuya"
            href="/universidades/pedir"
            text="Pedí tu carrera con el link a su plan de estudios y la sumamos."
            title="¿No está la tuya?"
            tone="pink"
          />
        </div>
      </section>
    </BrowseShell>
  );
}
