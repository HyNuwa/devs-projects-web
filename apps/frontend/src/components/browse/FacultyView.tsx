import { Building2, CalendarDays, FileText, GraduationCap, Layers } from 'lucide-react';

import { browsePath, type FacultyPage } from '@/lib/catalog-client';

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
  Tile,
  tile,
} from './BrowseShell';

/** «Carreras de Ingeniería» from «Facultad de Ingeniería»; other names keep their article. */
export function facultyTitle(name: string) {
  const match = /^facultad de\s+(.+)$/i.exec(name.trim());
  return match
    ? { lead: 'Carreras de', accent: match[1] }
    : { lead: 'Carreras de la', accent: name };
}

/** Step 3: a facultad's carreras, by name. */
export function FacultyView({ data }: { data: FacultyPage }) {
  const { university, faculty, careers } = data;
  const askHref = `/universidades/pedir?facultad=${encodeURIComponent(faculty.id)}`;

  return (
    <BrowseShell
      trail={[
        { href: browsePath.universities(), label: 'Universidades' },
        { href: browsePath.university(university.shortName), label: university.shortName },
        { label: faculty.shortName },
      ]}
    >
      <BrowseHero
        art={/ingenier/i.test(faculty.name) ? 'heroIngenieria' : 'heroCampus'}
        badge={
          <Tile tone={tile(0)}>
            <Building2 className="size-6" strokeWidth={2} />
          </Tile>
        }
        description="Elegí tu carrera para ver sus materias, año por año."
        eyebrow={
          <Eyebrow>
            {faculty.name} · {university.shortName}
          </Eyebrow>
        }
        note="cada carrera, sus materias"
        title={facultyTitle(faculty.name)}
      />

      <section aria-labelledby="carreras-titulo" className="grid gap-5">
        <BrowseSectionHeader
          eyebrow="Carreras"
          id="carreras-titulo"
          subtitle={careers.length > 0 ? 'Ordenadas por nombre.' : undefined}
          title={
            careers.length > 0
              ? `${count(careers.length, 'carrera', 'carreras')} en la facultad`
              : 'Carreras de la facultad'
          }
        />
        {careers.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <p className="flex min-h-32 items-center justify-center rounded-2xl border-[1.5px] border-dashed border-line p-6 text-center text-sm font-semibold text-muted-foreground">
              Todavía no cargamos sus carreras.
            </p>
            <AskCard
              art="gatoChecklist"
              eyebrow="Sumá la tuya"
              href={askHref}
              text="Pedila con el link a su plan de estudios y la sumamos."
              title="¿Estudiás acá?"
              tone="blue"
            />
          </div>
        ) : (
          <ul
            aria-label="Carreras"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {careers.map((career, index) => (
              <li className={cardClassName} key={career.id}>
                <Tile className="size-[3.25rem] rounded-[14px]" tone={tile(index)}>
                  <GraduationCap className="size-6" strokeWidth={2} />
                </Tile>
                <h3 className="text-balance mt-3.5 break-words text-xl font-extrabold leading-tight tracking-[-0.03em]">
                  {career.name}
                </h3>
                {career.subjectCount === 0 ? (
                  <p className="mt-3 border-t-[1.5px] border-line pt-3 text-[0.8125rem] font-medium text-muted-foreground">
                    Todavía no cargamos sus materias.
                  </p>
                ) : (
                  <p className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5 border-t-[1.5px] border-line pt-3">
                    {career.years ? (
                      <Fact icon={<CalendarDays />}>{count(career.years, 'año', 'años')}</Fact>
                    ) : null}
                    <Fact icon={<Layers />}>
                      {count(career.subjectCount, 'materia', 'materias')}
                    </Fact>
                    <Fact icon={<FileText />}>
                      {count(career.materialCount, 'material', 'materiales')}
                    </Fact>
                  </p>
                )}
                <div className="mt-auto pt-4">
                  <CardAction
                    filled={career.materialCount > 0}
                    href={browsePath.career(university.shortName, faculty.shortName, career.code)}
                  >
                    Ver materias
                  </CardAction>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </BrowseShell>
  );
}
