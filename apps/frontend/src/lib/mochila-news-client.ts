import { api } from '@/lib/api';
import type { Paginated } from '@/types/material';
export type NewsSubject = { id: string; code: string | null; name: string };
export type MochilaNewsItem = {
  id: string;
  kind: 'MATERIAL' | 'COURSE_REVIEW' | 'EXAM_EXPERIENCE';
  title: string;
  createdAt: string;
  subject: NewsSubject;
};
export type MaterialImpact = {
  id: string;
  title: string;
  subject: NewsSubject;
  count: number;
  firstVisit: boolean;
};
export type MochilaImpact = { items: MaterialImpact[]; total: number };
export const getMochilaNews = async (
  page = 1,
  limit: 3 | 12 = 3,
  { skipAuthRedirect = false }: { skipAuthRedirect?: boolean } = {},
): Promise<Paginated<MochilaNewsItem>> =>
  (
    await api.get<Paginated<MochilaNewsItem>>('/me/mochila/news', {
      params: { page, limit },
      skipAuthRedirect,
    })
  ).data;
export const recordMochilaVisit = async (): Promise<MochilaImpact> =>
  (await api.post<MochilaImpact>('/me/mochila/visit', {})).data;

export const MOCHILA_SUBJECTS_CHANGED = 'private-subjects-changed';
