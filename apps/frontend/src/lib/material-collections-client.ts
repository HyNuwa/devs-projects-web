import { api } from '@/lib/api';
import type { SavedMaterial } from './mochila-client';
import type { Material, Paginated } from '@/types/material';
import { notifyPrivateMaterialsChanged } from './private-materials-events';

export type MaterialCollection = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  resourceCount: number;
};
export type CollectionDetail = Paginated<SavedMaterial> & { collection: MaterialCollection };
export type CollectionCandidate = Material & { inCollection: boolean };
const path = (id: string) => `/me/collections/${encodeURIComponent(id)}`;
export async function getCollections(page = 1): Promise<Paginated<MaterialCollection>> {
  return (
    await api.get<Paginated<MaterialCollection>>('/me/collections', { params: { page, limit: 6 } })
  ).data;
}
export async function getCollection(id: string, page = 1): Promise<CollectionDetail> {
  return (await api.get<CollectionDetail>(path(id), { params: { page, limit: 6 } })).data;
}
export async function getCollectionCandidates(
  id: string,
  query: { search?: string; page?: number } = {},
): Promise<Paginated<CollectionCandidate>> {
  return (
    await api.get<Paginated<CollectionCandidate>>(`${path(id)}/candidates`, {
      params: {
        page: query.page ?? 1,
        limit: 6,
        ...(query.search ? { search: query.search } : {}),
      },
    })
  ).data;
}
export async function createCollection(name: string): Promise<MaterialCollection> {
  return (await api.post<MaterialCollection>('/me/collections', { name })).data;
}
export async function renameCollection(id: string, name: string) {
  return (await api.patch(path(id), { name })).data;
}
export async function deleteCollection(id: string) {
  await api.delete(path(id));
}
export async function addCollectionMaterial(id: string, materialId: string) {
  await api.put(`${path(id)}/materials/${encodeURIComponent(materialId)}`);
  notifyPrivateMaterialsChanged();
}
export async function removeCollectionMaterial(id: string, materialId: string) {
  await api.delete(`${path(id)}/materials/${encodeURIComponent(materialId)}`);
  notifyPrivateMaterialsChanged();
}
