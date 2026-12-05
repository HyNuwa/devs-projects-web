import { Building2, FileText, GraduationCap, School } from 'lucide-react';

import { browsePath, type UniversityPage } from '@/lib/catalog-client';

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
  splitTitle,
  Tile,
  tile,
} from './BrowseShell';

/** «Facultad» or «Escuela», read from the name; nothing when it says neither. */
function kindOf(name: string) {
  if (/^facultad\b/i.test(name)) return 'Facultad';
  if (/^escuela\b/i.test(name)) return 'Escuela';
  return null;
}

/** Step 2: a universidad's facultades, those with carreras first. */
export function UniversityView({ data }: { data: UniversityPage }) {
  const { university, faculties } = data;
  const careers = faculties.reduce((sum, faculty) => sum + faculty.careerCount, 0);
  const materials = faculties.reduce((sum, faculty) => sum + faculty.materialCount, 0);
  const chips = [
    count(faculties.length, 'unidad académica', 'unidades académicas'),
    count(careers, 'carrera', 'carreras'),
    count(materials, 'material', 'materiales'),
  ];

  return (
    <BrowseShell
      trail={[
        { href: browsePath.universities(), label: 'Universidades' },
        { label: university.shortName },
      ]}
    >
      <BrowseHero
        art="heroCampus"
        badge={
          <Tile tone={tile(0)}>
            <Initials>{university.shortName}</Initials>
          </Tile>
        }
        description="Elegí tu facultad o escuela para ver sus carreras y, en cada una, sus materias."
        eyebrow={<Eyebrow>Materias · Paso 2</Eyebrow>}
        title={splitTitle(university.name)}
      >
        <ul aria-label="En números" className="mt-5 flex flex-wrap gap-2.5">
          {chips.map((chip) => (
            <li
              className="rounded-[7px] border-[1.5px] border-foreground bg-card px-2.5 py-1 text-xs font-bold"
              key={chip}
            >
              {chip}
            </li>
          ))}
        </ul>
      </BrowseHero>

      <section aria-labelledby="facultades-titulo" className="grid gap-5">
        <BrowseSectionHeader
          eyebrow="Unidades académicas"
          id="facultades-titulo"
          subtitle="Las que ya tienen carreras cargadas van primero."
          title="Facultades y escuelas"
        />
        {faculties.length === 0 ? (
          <p className="rounded-2xl border-[1.5px] border-dashed border-line p-6 text-center text-sm font-semibold text-muted-foreground">
            Todavía no cargamos sus facultades.
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {faculties.length > 0 ? (
            <ul aria-label="Facultades" className="contents" role="list">
              {faculties.map((faculty, index) => {
                const kind = kindOf(faculty.name);
                const Icon = kind === 'Escuela' ? School : Building2;
                return (
                  <li className={cardClassName} key={faculty.id}>
                    <Tile className="size-[3.25rem] rounded-[14px]" tone={tile(index)}>
                      <Icon className="size-6" strokeWidth={2} />
                    </Tile>
                    {kind ? (
                      <p className="mt-3.5 w-fit rounded-[7px] border-[1.5px] border-foreground bg-card px-2.5 py-0.5 text-xs font-bold">
                        {kind}
                      </p>
                    ) : null}
                    <h3 className="text-balance mt-2.5 break-words text-[1.1875rem] font-extrabold leading-tight tracking-[-0.025em]">
                      {faculty.name}
                    </h3>
                    <p className="mt-1 text-xs font-bold tracking-[0.08em] text-link">
                      {faculty.shortName} · {university.shortName}
                    </p>
                    {faculty.careerCount === 0 ? (
                      <p className="mt-2.5 text-[0.8125rem] font-medium leading-snug text-muted-foreground">
                        Todavía no cargamos sus carreras.
                      </p>
                    ) : (
                      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                        <Fact icon={<GraduationCap />}>
                          {count(faculty.careerCount, 'carrera', 'carreras')}
                        </Fact>
                        <Fact icon={<FileText />}>
                          {count(faculty.materialCount, 'material', 'materiales')}
                        </Fact>
                      </p>
                    )}
                    <div className="mt-auto pt-4">
                      <CardAction
                        filled={faculty.materialCount > 0}
                        href={browsePath.faculty(university.shortName, faculty.shortName)}
                      >
                        Ver carreras
                      </CardAction>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <AskCard
            art="gatoChecklist"
            eyebrow="Sumá la tuya"
            href="/universidades/pedir"
            text="Si estudiás acá y tu carrera no aparece, pedila con el link a su plan de estudios."
            title="¿No está tu carrera?"
            tone="blue"
          />
        </div>
      </section>
    </BrowseShell>
  );
}
