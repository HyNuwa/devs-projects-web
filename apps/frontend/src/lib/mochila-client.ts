import { api } from '@/lib/api';
import type { Material, Paginated } from '@/types/material';

/** Session-owned list; no caller-supplied owner identifier is accepted. */
export async function getSavedMaterials(page = 1): Promise<Paginated<Material>> {
  return (await api.get<Paginated<Material>>('/materials/saved', { params: { page, limit: 6 } }))
    .data;
}
