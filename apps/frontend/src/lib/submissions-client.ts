import { api } from '@/lib/api';
import type { ModerationTargetType } from '@/lib/report-client';
import type { Availability, Intent } from '@/lib/classifieds-client';

export type PublicationStatus = 'PUBLISHED' | 'PENDING_REVIEW' | 'REJECTED' | 'HIDDEN' | 'REMOVED';

export type Submission = {
  type: ModerationTargetType | 'EVENT';
  id: string;
  title: string;
  /** Existing public material category; absent for older API responses. */
  resourceType?: string | null;
  /** Null for eventos, which belong to a facultad rather than a materia. */
  subject: { id: string; code: string | null; name: string } | null;
  isAnonymous: boolean;
  status: PublicationStatus;
  reason: string | null;
  statusChangedAt: string;
  createdAt: string;
  canResubmit: boolean;
  /** For `Retirado`: whether it can still be appealed, and the appeal's answer. */
  retiro?: {
    caseId: string;
    decidedAt: string;
    appealable: boolean;
    appealDeadline: string | null;
    appeal: {
      status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
      answer: string | null;
      answeredAt: string | null;
    } | null;
  } | null;
  /** Only for eventos: the start of the first fecha still upcoming, and Me interesa. */
  event: { firstUpcomingAt: string | null; interestCount: number } | null;
  classified?: { intent: Intent; availability: Availability; expiresAt: string };
};

export async function getMySubmissions(): Promise<Submission[]> {
  const response = await api.get<Submission[]>('/me/submissions');
  return response.data;
}

/** Returns a contribution rejected in revisión previa to review, optionally with a new file. */
export async function resubmit(
  type: ModerationTargetType,
  id: string,
  file?: File | null,
): Promise<void> {
  const path = `/me/submissions/${type}/${encodeURIComponent(id)}/resubmit`;
  if (file) {
    const body = new FormData();
    body.append('file', file);
    await api.post(path, body);
    return;
  }
  await api.post(path);
}
