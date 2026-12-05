'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, FileText, GraduationCap, Search } from 'lucide-react';

import { focusRing } from '@/components/home/home-ui';
import { cn } from '@/components/ui/shadcn/utils';
import {
  browsePath,
  type CareerOptativa,
  type CareerPage,
  type CareerSubject,
} from '@/lib/catalog-client';

import { BrowseHero, BrowseShell, count, Eyebrow, splitTitle, Tile, tile } from './BrowseShell';

const ordinal = (value: number) => `${value}.º`;

/** 0 is anual (catalog-editing); it goes first in its año. */
const semesterId = (year: number, semester: number) =>
  semester === 0 ? `anio-${year}-anual` : `anio-${year}-c${semester}`;

/** Materias grouped by año, then anuales and each cuatrimestre, keeping the server's order. */
function group(subjects: CareerSubject[]) {
  const years = new Map<number, Map<number, CareerSubject[]>>();
  for (const subject of subjects) {
    const semesters = years.get(subject.year) ?? new Map<number, CareerSubject[]>();
    semesters.set(subject.semester, [...(semesters.get(subject.semester) ?? []), subject]);
    years.set(subject.year, semesters);
  }
  return [...years.entries()]
    .sort(([a], [b]) => a - b)
    .map(
      ([year, semesters]) => [year, [...semesters.entries()].sort(([a], [b]) => a - b)] as const,
    );
}

/** Lowercase without accents, so «algebra» finds «Álgebra Lineal». */
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');

type Section = {
  key: string;
  id: string;
  title: string;
  /** Rows of materias: one per anual or cuatrimestre, or a single row for optativas. */
  rows: { id?: string; label?: [string, string]; subjects: CareerOptativa[] }[];
};

function sectionsOf(subjects: CareerSubject[], optativas: CareerOptativa[]): Section[] {
  const sections: Section[] = group(subjects).map(([year, semesters]) => ({
    key: String(year),
    id: `anio-${year}`,
    title: `${ordinal(year)} año`,
    rows: semesters.map(([semester, list]) => ({
      id: semesterId(year, semester),
      label: semester === 0 ? ['Anual', ''] : [ordinal(semester), 'cuatrimestre'],
      subjects: list,
    })),
  }));
  if (optativas.length > 0) {
    sections.push({
      key: 'optativas',
      id: 'optativas',
      title: 'Optativas',
      rows: [{ subjects: optativas }],
    });
  }
  return sections;
}

const chipClass = (active: boolean) =>
  cn(
    'inline-flex min-h-11 shrink-0 items-center rounded-[11px] border-[1.5px] border-foreground px-4 text-sm font-bold transition-colors',
    active ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-secondary',
    focusRing,
  );

function SubjectCard({ subject, career }: { subject: CareerOptativa; career: string }) {
  return (
    <li className="min-w-0">
      <Link
        className={cn(
          'group flex h-full min-h-24 flex-col rounded-[13px] border-[1.5px] border-foreground bg-card px-3.5 py-3 text-foreground transition-shadow hover:shadow-pop',
          focusRing,
        )}
        href={`/materias/${encodeURIComponent(subject.code ?? subject.id)}?carrera=${career}`}
      >
        <span className="flex items-center justify-between gap-2">
          {subject.code ? (
            <span className="truncate rounded-md bg-pastel-blue px-2 py-0.5 text-xs font-extrabold tracking-[0.06em] text-link">
              {subject.code}
            </span>
          ) : (
            <span />
          )}
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground group-hover:text-link"
          />
        </span>
        <span className="mt-2 break-words text-[0.9375rem] font-extrabold leading-snug tracking-[-0.02em]">
          {subject.name}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2.5 text-xs font-semibold text-muted-foreground">
          {subject.credits ? <span>{count(subject.credits, 'crédito', 'créditos')}</span> : null}
          <span className="inline-flex items-center gap-1">
            <FileText aria-hidden="true" className="size-3.5" />
            {count(subject.materialCount, 'material', 'materiales')}
          </span>
        </span>
      </Link>
    </li>
  );
}

function YearSection({
  section,
  career,
  expanded,
  onToggle,
}: {
  section: Section;
  career: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const bodyId = useId();
  const all = section.rows.flatMap((row) => row.subjects);
  const credits = all.reduce((sum, subject) => sum + (subject.credits ?? 0), 0);
  const preview = all.slice(0, 4).map((subject) => subject.name);
  const rest = all.length - preview.length;

  return (
    <section
      aria-labelledby={section.id}
      className="rounded-2xl border-[1.5px] border-foreground bg-card px-4 py-4 sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2
          className="text-balance text-xl font-extrabold tracking-[-0.035em] sm:text-2xl"
          id={section.id}
        >
          {section.title}
        </h2>
        <span className="rounded-[7px] bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
          {count(all.length, 'materia', 'materias')}
        </span>
        {credits > 0 ? (
          <span className="rounded-[7px] bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            {count(credits, 'crédito', 'créditos')}
          </span>
        ) : null}
        {!expanded ? (
          <p className="order-last w-full min-w-0 text-[0.8125rem] font-medium text-muted-foreground md:order-none md:w-auto md:flex-1 md:truncate">
            {preview.join(' · ')}
            {rest > 0 ? ` · y ${rest} más` : ''}
          </p>
        ) : null}
        <button
          aria-controls={bodyId}
          aria-expanded={expanded}
          className={cn(
            'ml-auto inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[0.8125rem] font-bold text-link hover:underline',
            focusRing,
          )}
          onClick={onToggle}
          type="button"
        >
          {expanded ? 'Contraer' : 'Ver'}
          <span className="sr-only"> {section.title}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn('size-4 transition-transform', expanded && 'rotate-180')}
          />
        </button>
      </div>
      <div hidden={!expanded} id={bodyId}>
        {expanded ? (
          <div className="mt-4 grid gap-4">
            {section.rows.map((row) => (
              <div
                className={cn(
                  'grid gap-3',
                  row.label && 'md:grid-cols-[7rem_minmax(0,1fr)] md:gap-4',
                )}
                key={row.id ?? section.key}
              >
                {row.label ? (
                  <h3
                    className="text-balance flex items-baseline gap-1.5 md:block md:border-r-[1.5px] md:border-dashed md:border-line md:pr-3 md:pt-1"
                    id={row.id}
                  >
                    <span className="text-lg font-extrabold tracking-[-0.03em] md:block md:text-xl">
                      {row.label[0]}
                    </span>
                    {row.label[1] ? (
                      <>
                        {' '}
                        <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                          {row.label[1]}
                        </span>
                      </>
                    ) : null}
                  </h3>
                ) : null}
                <ul
                  aria-labelledby={row.id ?? section.id}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
                >
                  {row.subjects.map((subject) => (
                    <SubjectCard career={career} key={subject.id} subject={subject} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Step 4: a carrera's materias by año and cuatrimestre, then its optativas,
 * without plans (ADR 0003).
 */
export function CareerView({ data }: { data: CareerPage }) {
  const { university, faculty, career, subjects, optativas } = data;
  const sections = useMemo(() => sectionsOf(subjects, optativas), [subjects, optativas]);
  const [filter, setFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  // The first two sections start open; the rest show their names until opened.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // A new año or search opens what it shows again.
  const narrow = (nextFilter: string, nextQuery: string) => {
    setFilter(nextFilter);
    setQuery(nextQuery);
    setToggled({});
  };
  const materials = [...subjects, ...optativas].reduce((sum, s) => sum + s.materialCount, 0);

  const needle = fold(query.trim());
  const narrowed = filter !== 'all' || needle !== '';
  const visible = sections
    .filter((section) => filter === 'all' || section.key === filter)
    .map((section) => ({
      ...section,
      rows: section.rows
        .map((row) => ({
          ...row,
          subjects: needle
            ? row.subjects.filter((subject) => fold(subject.name).includes(needle))
            : row.subjects,
        }))
        .filter((row) => row.subjects.length > 0),
    }))
    .filter((section) => section.rows.length > 0);

  const stats = [
    career.years ? { value: count(career.years, 'año', 'años'), label: 'duración' } : null,
    { value: career.subjectCount.toLocaleString('es-AR'), label: 'materias' },
    career.credits > 0
      ? { value: career.credits.toLocaleString('es-AR'), label: 'créditos' }
      : null,
    {
      value: materials.toLocaleString('es-AR'),
      label: materials === 1 ? 'material compartido' : 'materiales compartidos',
      accent: true,
    },
  ].filter((stat): stat is { value: string; label: string; accent?: boolean } => stat !== null);

  return (
    <BrowseShell
      trail={[
        { href: browsePath.universities(), label: 'Universidades' },
        { href: browsePath.university(university.shortName), label: university.shortName },
        {
          href: browsePath.faculty(university.shortName, faculty.shortName),
          label: faculty.shortName,
        },
        { label: career.name },
      ]}
    >
      <BrowseHero
        aside={
          <aside
            aria-label="Plan de estudios"
            className="w-full rounded-2xl border-[1.5px] border-foreground bg-card p-5 lg:ml-auto lg:max-w-[22.5rem]"
          >
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
              Plan de estudios
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3.5">
              {stats.map((stat) => (
                <div className="flex flex-col-reverse" key={stat.label}>
                  <dt className="text-xs font-semibold text-muted-foreground">{stat.label}</dt>
                  <dd
                    className={cn(
                      'text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em]',
                      stat.accent && 'text-link',
                    )}
                  >
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
            {career.planUrl ? (
              <div className="mt-4 border-t-[1.5px] border-line pt-3">
                <a
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-bold text-link hover:underline',
                    focusRing,
                  )}
                  href={career.planUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Plan oficial <span aria-hidden="true">↗</span>
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </div>
            ) : null}
          </aside>
        }
        badge={
          <Tile tone={tile(0)}>
            <GraduationCap className="size-6" strokeWidth={2} />
          </Tile>
        }
        description="Las materias de la carrera, año por año. Tocá una para ver sus parciales, apuntes y lo que contaron quienes ya la cursaron."
        eyebrow={<Eyebrow>Carrera · {faculty.name}</Eyebrow>}
        title={splitTitle(career.name)}
      />

      {sections.length === 0 ? (
        <p className="rounded-2xl border-[1.5px] border-dashed border-line p-6 text-center text-sm font-semibold text-muted-foreground">
          Todavía no cargamos sus materias.
        </p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
            <div
              aria-label="Filtrar por año"
              className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
              role="group"
            >
              <button
                aria-pressed={filter === 'all'}
                className={chipClass(filter === 'all')}
                onClick={() => narrow('all', query)}
                type="button"
              >
                Todas
              </button>
              {sections.map((section) => (
                <button
                  aria-pressed={filter === section.key}
                  className={chipClass(filter === section.key)}
                  key={section.key}
                  onClick={() => narrow(section.key, query)}
                  type="button"
                >
                  {section.title}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:ml-auto lg:w-80" role="search">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-secondary-foreground"
              />
              <input
                aria-label="Buscá una materia de la carrera"
                className="min-h-11 w-full rounded-xl border-2 border-foreground bg-card pl-10 pr-3.5 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                onChange={(event) => narrow(filter, event.target.value)}
                placeholder="Buscá una materia de la carrera…"
                type="search"
                value={query}
              />
            </div>
          </div>

          {visible.length === 0 ? (
            <p
              className="rounded-2xl border-[1.5px] border-dashed border-line p-6 text-center text-sm font-semibold text-muted-foreground"
              role="status"
            >
              Ninguna materia coincide con «{query.trim()}».
            </p>
          ) : (
            visible.map((section) => {
              const index = sections.findIndex((s) => s.key === section.key);
              const expanded = toggled[section.key] ?? (narrowed || index < 2);
              return (
                <YearSection
                  career={career.slug}
                  expanded={expanded}
                  key={section.key}
                  onToggle={() => setToggled((state) => ({ ...state, [section.key]: !expanded }))}
                  section={section}
                />
              );
            })
          )}
        </div>
      )}
    </BrowseShell>
  );
}
