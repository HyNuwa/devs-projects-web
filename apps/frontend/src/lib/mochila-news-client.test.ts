import { beforeEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { getMochilaNews, recordMochilaVisit } from './mochila-news-client';
vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
it('uses bounded session-owned news and sends no owner or count in the snapshot request', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: { page: 2 } } });
  vi.mocked(api.post).mockResolvedValue({ data: { items: [], total: 0 } });
  expect(await getMochilaNews(2)).toEqual({ data: [], meta: { page: 2 } });
  expect(api.get).toHaveBeenCalledWith('/me/mochila/news', {
    params: { page: 2, limit: 3 },
    skipAuthRedirect: false,
  });
  expect(await recordMochilaVisit()).toEqual({ items: [], total: 0 });
  expect(api.post).toHaveBeenCalledWith('/me/mochila/visit', {});
});
it('supports a full news page without changing the compact default or sending account filters', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: { page: 2 } } });
  await getMochilaNews(2, 12);
  expect(api.get).toHaveBeenCalledWith('/me/mochila/news', {
    params: { page: 2, limit: 12 },
    skipAuthRedirect: false,
  });
});

it('opts the background header read out of login redirects without changing private page reads', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: { page: 1 } } });
  await getMochilaNews(1, 3, { skipAuthRedirect: true });
  expect(api.get).toHaveBeenCalledWith('/me/mochila/news', {
    params: { page: 1, limit: 3 },
    skipAuthRedirect: true,
  });
});
