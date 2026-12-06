import { cn } from '@/components/ui/shadcn/utils';
import { focusRing } from '@/components/home/home-ui';
import { resourceTypeOptions } from '@/lib/presentation-labels';
import type { MaterialSearchState } from '@/lib/material-search-state';
import type { Subject } from '@/types/subject';
import type { Professor } from '@/types/professor';

type Patch = Partial<
  Pick<MaterialSearchState, 'subjectId' | 'resourceType' | 'professorId' | 'academicYear' | 'sort'>
>;
const pill = cn(
  'min-h-11 min-w-0 touch-manipulation rounded-[10px] border-[1.5px] border-foreground bg-card px-2.5 text-sm font-bold text-foreground',
  focusRing,
);

/** One compact filter row; each selection is immediately represented in the URL. */
export function CompactMaterialFilters({
  state,
  subjects,
  professors,
  onChange,
}: {
  state: MaterialSearchState;
  subjects: Subject[];
  professors: Professor[];
  onChange: (patch: Patch) => void;
}) {
  const newestYear = new Date().getUTCFullYear() + 1;
  // These are supported calendar filter values, not claims that records exist in each year.
  const years = Array.from({ length: newestYear - 1900 + 1 }, (_, index) => newestYear - index);
  return (
    <div className="min-w-0 flex-1 overflow-x-auto py-1">
      <div className="flex w-max min-w-full items-center gap-2">
        <span className="hidden shrink-0 text-sm font-extrabold tracking-[0.12em] text-muted-foreground lg:block">
          FILTRAR
        </span>
        <select
          aria-label="Materia"
          className={cn(pill, 'hidden w-[168px] shrink-0 lg:block')}
          value={state.subjectId ?? ''}
          onChange={(event) => onChange({ subjectId: event.target.value || undefined })}
        >
          <option value="">Materia: todas</option>
          {state.subjectId && !subjects.some((subject) => subject.id === state.subjectId) ? (
            <option value={state.subjectId}>Materia: seleccionada</option>
          ) : null}
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              Materia: {subject.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Tipo de recurso"
          className={cn(pill, 'w-[128px] shrink-0')}
          value={state.resourceType ?? ''}
          onChange={(event) =>
            onChange({
              resourceType: (event.target.value ||
                undefined) as MaterialSearchState['resourceType'],
            })
          }
        >
          <option value="">Tipo: todos</option>
          {resourceTypeOptions.map(({ label, value }) => (
            <option key={value} value={value}>
              Tipo: {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Profesor"
          className={cn(pill, 'hidden w-[168px] shrink-0 lg:block')}
          value={state.professorId ?? ''}
          onChange={(event) => onChange({ professorId: event.target.value || undefined })}
        >
          <option value="">Profesor/a: todos</option>
          {state.professorId &&
          !professors.some((professor) => professor.id === state.professorId) ? (
            <option value={state.professorId}>Profesor/a: seleccionado</option>
          ) : null}
          {professors.map((professor) => (
            <option key={professor.id} value={professor.id}>
              Profesor/a: {professor.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Ciclo lectivo"
          className={cn(pill, 'w-[128px] shrink-0')}
          value={state.academicYear ?? ''}
          onChange={(event) =>
            onChange({ academicYear: event.target.value ? Number(event.target.value) : undefined })
          }
        >
          <option value="">Ciclo: todos</option>
          {years.map((year) => (
            <option key={year} value={year}>
              Ciclo: {year}
            </option>
          ))}
        </select>
        <select
          aria-label="Ordenar por"
          className={cn(pill, 'ml-auto w-[152px] shrink-0')}
          value={state.sort}
          onChange={(event) =>
            onChange({ sort: event.target.value as MaterialSearchState['sort'] })
          }
        >
          <option value="RELEVANCE">Más relevantes</option>
          <option value="RECENT">Más recientes</option>
        </select>
      </div>
    </div>
  );
}
