import { afterEach, expect, it, vi } from 'vitest';
import { api } from './api';
import {
  addCollectionMaterial,
  createCollection,
  deleteCollection,
  getCollection,
  getCollectionCandidates,
  getCollections,
  removeCollectionMaterial,
  renameCollection,
} from './material-collections-client';
import { unsaveCollectionCount } from './collection-unsave';
import { PRIVATE_MATERIALS_CHANGED } from './private-materials-events';

vi.mock('./api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
afterEach(() => vi.resetAllMocks());

it('uses only authenticated self paths and bounded pagination without an owner identifier', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: { total: 0 } } });
  await getCollections(2);
  await getCollection('collection/1', 3);
  await getCollectionCandidates('collection/1', { search: 'grafos', page: 2 });
  expect(api.get).toHaveBeenNthCalledWith(1, '/me/collections', { params: { page: 2, limit: 6 } });
  expect(api.get).toHaveBeenNthCalledWith(3, '/me/collections/collection%2F1/candidates', {
    params: { search: 'grafos', page: 2, limit: 6 },
  });
  expect(api.get).toHaveBeenNthCalledWith(2, '/me/collections/collection%2F1', {
    params: { page: 3, limit: 6 },
  });
});

it('encodes CRUD and membership paths and invalidates saved reads only after a successful auto-save', async () => {
  vi.mocked(api.post).mockResolvedValue({ data: { id: 'c1' } });
  vi.mocked(api.patch).mockResolvedValue({ data: { name: 'Final' } });
  vi.mocked(api.put).mockResolvedValue({ data: { added: true, isSaved: true } });
  const changed = vi.fn();
  window.addEventListener(PRIVATE_MATERIALS_CHANGED, changed);
  try {
    await createCollection('Grafos');
    await renameCollection('c1', 'Final');
    await addCollectionMaterial('c1', 'material/1');
    expect(changed).toHaveBeenCalledTimes(1);
    vi.mocked(api.put).mockRejectedValueOnce(new Error('offline'));
    await expect(addCollectionMaterial('c1', 'm2')).rejects.toThrow('offline');
    expect(changed).toHaveBeenCalledTimes(1);
    await removeCollectionMaterial('c1', 'material/1');
    await deleteCollection('c1');
    expect(changed).toHaveBeenCalledTimes(2);
    expect(api.post).toHaveBeenCalledWith('/me/collections', { name: 'Grafos' });
    expect(api.patch).toHaveBeenCalledWith('/me/collections/c1', { name: 'Final' });
    expect(api.put).toHaveBeenCalledWith('/me/collections/c1/materials/material%2F1');
    expect(api.delete).toHaveBeenCalledWith('/me/collections/c1/materials/material%2F1');
    expect(api.delete).toHaveBeenCalledWith('/me/collections/c1');
  } finally {
    window.removeEventListener(PRIVATE_MATERIALS_CHANGED, changed);
  }
});

it('accepts only a real positive coded collection-conflict count', () => {
  const conflict = (collectionCount: unknown) => ({
    response: { data: { code: 'COLLECTION_CONFIRMATION_REQUIRED', collectionCount } },
  });
  expect(unsaveCollectionCount(conflict(2))).toBe(2);
  for (const error of [
    new Error('offline'),
    conflict(0),
    conflict(-1),
    conflict('2'),
    conflict(1.5),
    { response: { data: { code: 'OTHER', collectionCount: 2 } } },
  ])
    expect(unsaveCollectionCount(error)).toBeNull();
});
