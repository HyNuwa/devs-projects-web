import type { PublicationTag } from '@/lib/publication-tags';
import { api } from '@/lib/api';
import type { ModerationTargetType, ReportReason } from '@/lib/report-client';
import type { PublicationStatus } from '@/lib/submissions-client';
import type { EventAudience, EventCategory, EventModality } from '@/types/events';
import type { Intent } from '@/lib/classifieds-client';

export type ModerationDecision = 'KEEP_VISIBLE' | 'REMOVE' | 'RESTORE' | 'APPROVE' | 'REJECT';

export type CaseSubject = { id: string; code: string | null; name: string };

export type QueueItem = {
  caseId: string;
  kind: 'REPORTS' | 'PRIOR_REVIEW';
  targetType: ModerationTargetType;
  targetId: string;
  label: string;
  /** Null for an evento, which belongs to a facultad instead of a materia. */
  subject: CaseSubject | null;
  isAnonymous: boolean;
  targetStatus: PublicationStatus;
  reportCount: number;
  topReason: ReportReason | null;
  highPriority: boolean;
  openedAt: string;
  overdueHidden: boolean;
  /** When the caso should be decided (48 h for hidden content, 7 days otherwise). */
  dueAt?: string;
};

export type ModerationQueue = {
  /** Casos past their response time, most overdue first. */
  vencidos?: QueueItem[];
  hidden: QueueItem[];
  priorReview: QueueItem[];
  reported: QueueItem[];
};

export type CaseAuthor =
  | { hidden: true }
  | {
      hidden: false;
      id: string;
      username: string;
      displayName: string | null;
      accountCreatedAt: string;
      publishedMaterials: number;
      removalsLast90Days: number;
    };

/** A material, reseña de cursada or experiencia de final under review. */
export type ContentCaseTarget = {
  type: Exclude<ModerationTargetType, 'EVENT' | 'CLASSIFIED'>;
  id: string;
  status: PublicationStatus;
  label: string;
  subject: CaseSubject;
  isAnonymous: boolean;
  comment?: string | null;
  /** Metadata already returned by the moderation detail endpoint. */
  academicYear?: number | null;
  recommendation?: number;
  year?: number;
  /** The temas que tomaron of an experiencia de final. */
  topics?: string[];
  description?: string | null;
  fileType?: string;
  resourceType?: string;
};

/**
 * An evento under review (openspec events/publishing «Evento casos in the
 * moderation panel»): always signed, with every fecha, past ones included.
 */
export type EventCaseTarget = {
  type: 'EVENT';
  id: string;
  status: PublicationStatus;
  label: string;
  subject: null;
  isAnonymous: false;
  /** The first flyer's stored path, or null to draw the generated cover. */
  cover: string | null;
  title: string;
  description: string;
  tags?: PublicationTag[];
  category: EventCategory;
  modality: EventModality;
  place: string | null;
  onlineUrl: string | null;
  registrationUrl: string | null;
  faculty: { id: string; name: string; shortName: string };
  dates: Array<{ startsAt: string; endsAt: string | null }>;
  /** Every flyer in order; position 0 is the cover. */
  images: Array<{ path: string; position: number }>;
  isFree: boolean;
  priceNote: string | null;
  /** Informative cupo. */
  capacity: number | null;
  audience: EventAudience;
};

export type ClassifiedCaseTarget = {
  type: 'CLASSIFIED';
  id: string;
  status: PublicationStatus;
  label: string;
  subject: null;
  isAnonymous: false;
  title: string;
  description: string;
  tags?: PublicationTag[];
  intent: Intent;
  faculty: { id: string; name: string; shortName: string };
  photos: { id: string; position: number }[];
};

export type CaseDetail = {
  caseId: string;
  kind: 'REPORTS' | 'PRIOR_REVIEW';
  status: 'OPEN' | 'CLOSED';
  highPriority: boolean;
  openedAt: string;
  overdueHidden: boolean;
  target: ContentCaseTarget | EventCaseTarget | ClassifiedCaseTarget;
  reports: Array<{
    reason: ReportReason;
    explanation: string | null;
    createdAt: string;
    qualifiedReporter: boolean;
  }>;
  author: CaseAuthor;
  history: Array<{
    caseId: string;
    kind: string;
    decision: ModerationDecision | null;
    decisionReason: string | null;
    closedAt: string | null;
  }>;
  viewer: { canDecide: boolean; conflict: 'OWN_CONTENT' | 'REPORTED' | null };
  /** «Advertir también» is preselected: this retiro would call for an advertencia. */
  warnSuggested?: boolean;
};

export type HistoryItem = {
  id: string;
  createdAt: string;
  action: string;
  actor: { system: true } | { system: false; username: string | null; hidden?: boolean };
  target: { type: ModerationTargetType; id: string | null; label: string | null } | null;
  targetUser: { username: string | null } | null;
  organization?: { id: string; label: string | null };
  caseId: string | null;
  reason: string | null;
  /** Only for ROLE_CHANGED, which only admins see. */
  roleChange?: { from: string; to: string } | null;
  /** Only for catálogo events, which only admins see (catalog-editing). */
  catalog?: {
    kind: 'UNIVERSITY' | 'FACULTY' | 'CAREER' | 'SUBJECT' | null;
    id: string | null;
    label: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
  } | null;
};

export type ModerationSummary = {
  overdueCases: number;
  openCases: number;
  pendingAppeals: number;
  pendingCorrections: number;
  /** Only for admins. */
  pendingProposals: number | null;
  /** The viewer's alcance de moderación (openspec moderation/scope). */
  scope: { all: boolean; faculties: ScopeFaculty[] };
};

export type ScopeFaculty = {
  id: string;
  name: string;
  shortName: string;
  university: { shortName: string };
};

/** The admin facultad filter, sent as `facultyId` when set. */
const scoped = (facultyId?: string) => (facultyId ? { params: { facultyId } } : undefined);

export async function getModerationSummary(facultyId?: string): Promise<ModerationSummary> {
  return (await api.get<ModerationSummary>('/moderation/summary', scoped(facultyId))).data;
}

export async function getModerationQueue(facultyId?: string): Promise<ModerationQueue> {
  return (await api.get<ModerationQueue>('/moderation/cases', scoped(facultyId))).data;
}

export async function getModerationCase(caseId: string): Promise<CaseDetail> {
  return (await api.get<CaseDetail>(`/moderation/cases/${encodeURIComponent(caseId)}`)).data;
}

export async function decideCase(
  caseId: string,
  decision: ModerationDecision,
  reason?: string,
  options: { warn?: boolean } = {},
): Promise<void> {
  await api.post(`/moderation/cases/${encodeURIComponent(caseId)}/decision`, {
    decision,
    ...(reason ? { reason } : {}),
    ...(options.warn !== undefined ? { warn: options.warn } : {}),
  });
}

export async function revealCaseAuthor(caseId: string, reason: string) {
  return (
    await api.post<Exclude<CaseAuthor, { hidden: true }>>(
      `/moderation/cases/${encodeURIComponent(caseId)}/reveal-author`,
      { reason },
    )
  ).data;
}

export async function getModerationHistory(filters: Record<string, string> = {}) {
  return (
    await api.get<{ items: HistoryItem[]; nextCursor: string | null }>('/moderation/history', {
      params: filters,
    })
  ).data;
}

/** Downloads the caso's file with the moderator session, for an in-page preview. */
export async function getCaseFile(caseId: string): Promise<Blob> {
  return (
    await api.get<Blob>(`/moderation/cases/${encodeURIComponent(caseId)}/file`, {
      responseType: 'blob',
    })
  ).data;
}

/** The caso's file, including the staged copy of a material in revisión previa. */
export function caseFileUrl(caseId: string): string {
  const base = api.defaults.baseURL ?? '';
  return `${base}/moderation/cases/${encodeURIComponent(caseId)}/file`;
}
