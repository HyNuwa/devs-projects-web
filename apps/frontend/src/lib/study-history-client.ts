import { api } from '@/lib/api';
import type { Material } from '@/types/material';

export type StudyHistoryEntry = {
  openedAt: string;
  material: Pick<
    Material,
    | 'id'
    | 'title'
    | 'resourceType'
    | 'academicYear'
    | 'fileType'
    | 'createdAt'
    | 'subject'
    | 'helpfulCount'
  > & {
    professor: { name: string } | null;
  };
};

export async function getStudyHistory(): Promise<StudyHistoryEntry[]> {
  return (await api.get<StudyHistoryEntry[]>('/me/study-history')).data;
}

/** Best-effort private activity must never interrupt a public material page. */
export async function recordMaterialOpen(id: string) {
  return (
    await api.post<{ recorded: true }>(
      `/materials/${encodeURIComponent(id)}/study-view`,
      undefined,
      { skipAuthRedirect: true },
    )
  ).data;
}
