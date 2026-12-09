import { api } from '@/lib/api';
import type { Paginated } from '@/types/material';

export type FollowedSubject = {
  subject: { id: string; code: string; name: string };
  followedAt: string;
  lastViewedAt: string;
  resourceCount: number;
  noveltyCount: number;
};
export async function getFollowedSubjects(page = 1): Promise<Paginated<FollowedSubject>> {
  return (
    await api.get<Paginated<FollowedSubject>>('/me/followed-subjects', {
      params: { page, limit: 6 },
    })
  ).data;
}
export async function setSubjectFollowed(id: string, following: boolean) {
  const path = `/subjects/${encodeURIComponent(id)}/follow`;
  return (
    following
      ? await api.put<{ following: boolean }>(path)
      : await api.delete<{ following: boolean }>(path)
  ).data;
}
export async function recordSubjectView(id: string) {
  return (
    await api.post<{ following: boolean }>(
      `/subjects/${encodeURIComponent(id)}/study-view`,
      undefined,
      { skipAuthRedirect: true },
    )
  ).data;
}
