import { api } from '@/lib/api';
import type { Material, Paginated } from '@/types/material';

export type SavedMaterial = Pick<
  Material,
  'id' | 'title' | 'resourceType' | 'academicYear' | 'subject' | 'helpfulCount'
> & { savedAt: string };

/** Session-owned list; no caller-supplied owner identifier is accepted. */
export async function getSavedMaterials(page = 1, limit = 6): Promise<Paginated<SavedMaterial>> {
  return (await api.get<Paginated<SavedMaterial>>('/materials/saved', { params: { page, limit } }))
    .data;
}
