import { api } from '@/lib/api';
import type { EventBacking } from '@/types/events';

export type OrganizerStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED';
export type OrganizerDecision = 'approve' | 'reject' | 'revoke';
export type OrganizerRequest = { name: string; facultyId: string; contact: string };
export type Organizer = EventBacking & {
  facultyId: string;
  status: OrganizerStatus;
  contact?: string;
  reason?: string | null;
  members: { user: { id: string; username: string } }[];
};

export const organizers = {
  eligible: async () => (await api.get<EventBacking[]>('/organizations/eligible')).data,
  mine: async () => (await api.get<Organizer[]>('/organizations/mine')).data,
  staff: async (facultyId?: string) =>
    (await api.get<Organizer[]>('/moderation/organizations', { params: { facultyId } })).data,
  request: (body: OrganizerRequest) => api.post('/organizations', body),
  add: (id: string, username: string) => api.put(`/organizations/${id}/members`, { username }),
  remove: (id: string, userId: string) => api.delete(`/organizations/${id}/members/${userId}`),
  decide: (id: string, action: OrganizerDecision, reason: string) =>
    api.post(`/moderation/organizations/${id}/${action}`, { reason }),
  staffRemove: (id: string, userId: string, reason: string) =>
    api.post(`/moderation/organizations/${id}/members/${userId}/remove`, { reason }),
};
