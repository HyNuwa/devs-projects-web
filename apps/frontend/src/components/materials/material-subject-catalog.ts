import { api } from '@/lib/api';
import { getData } from '@/lib/apiHelpers';
import type { CareerPage } from '@/lib/catalog-client';
import type { InstitutionTree } from '@/lib/study-plans-client';
import type { Subject } from '@/types/subject';

export type UploadPlacement = {
  subjectId: string;
  careerId: string;
  careerName: string;
  year: number | null;
  facultyId?: string;
  facultyName?: string;
  universityShortName?: string;
};

/** The existing public catalog supplies real placements, never code-derived years. */
export async function loadUploadPlacements(facultyId?: string): Promise<UploadPlacement[]> {
  const tree = getData<InstitutionTree>(await api.get('/institutions'));
  const paths = (Array.isArray(tree) ? tree : []).flatMap((university) =>
    (university.faculties ?? [])
      .filter((faculty) => !facultyId || faculty.id === facultyId)
      .flatMap((faculty) =>
        faculty.careers.map((career) =>
          [university.shortName, faculty.shortName, career.code]
            .map((value) => encodeURIComponent(value.toLowerCase()))
            .join('/'),
        ),
      ),
  );
  const placements: UploadPlacement[] = [];
  // Bound catalog fan-out; one failed carrera does not discard the others.
  for (let index = 0; index < paths.length; index += 4) {
    const pages = await Promise.allSettled(
      paths
        .slice(index, index + 4)
        .map((path) => api.get(`/institutions/browse/${path}`, { skipAuthRedirect: true })),
    );
    for (const page of pages) {
      if (page.status !== 'fulfilled') continue;
      const body = getData<CareerPage>(page.value);
      if (!body.career || !Array.isArray(body.subjects)) continue;
      for (const subject of [...body.subjects, ...(body.optativas ?? [])]) {
        placements.push({
          subjectId: subject.id,
          facultyId: body.faculty.id,
          facultyName: body.faculty.name,
          universityShortName: body.university.shortName,
          careerId: body.career.id,
          careerName: body.career.name,
          year: 'year' in subject && typeof subject.year === 'number' ? subject.year : null,
        });
      }
    }
  }
  return placements;
}

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');
const byCode = (a: Subject, b: Subject) =>
  (a.code ?? '').localeCompare(b.code ?? '', 'es', { numeric: true }) ||
  a.name.localeCompare(b.name, 'es');

export function uploadPlacementFor(subjectId: string, placements: readonly UploadPlacement[]) {
  return placements
    .filter((placement) => placement.subjectId === subjectId)
    .sort(
      (a, b) =>
        a.careerName.localeCompare(b.careerName, 'es') ||
        (a.year ?? Infinity) - (b.year ?? Infinity),
    )[0];
}

/** The catalog has no explicit position field: codes preserve 01, 02, 03 plan order. */
export function groupUploadSubjects(
  subjects: readonly Subject[],
  placements: readonly UploadPlacement[],
  query: string,
) {
  const groups = new Map<
    string,
    {
      key: string;
      careerName: string | null;
      year: number | null;
      label: string;
      subjects: Subject[];
    }
  >();
  for (const subject of subjects) {
    if (!fold(`${subject.name} ${subject.code ?? ''}`).includes(fold(query))) continue;
    const placement = uploadPlacementFor(subject.id, placements);
    const key = placement ? `${placement.careerId}:${placement.year}` : 'unknown';
    const group = groups.get(key) ?? {
      key,
      careerName: placement?.careerName ?? null,
      year: placement?.year ?? null,
      label: placement
        ? placement.year === null
          ? 'OPTATIVAS'
          : `${placement.year}° AÑO`
        : 'AÑO NO INFORMADO',
      subjects: [],
    };
    group.subjects.push(subject);
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort(
      (a, b) =>
        (a.careerName ?? '\uffff').localeCompare(b.careerName ?? '\uffff', 'es') ||
        (a.year ?? Infinity) - (b.year ?? Infinity),
    )
    .map((group) => ({ ...group, subjects: group.subjects.sort(byCode) }));
}
