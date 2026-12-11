import { api } from '@/lib/api';
import type { PublicationTag } from '@/lib/publication-tags';
import { priorReviewReasonText, type PriorReviewReason } from '@/lib/publication-outcome';
import type { PublicationStatus } from '@/lib/submissions-client';

export const intents = {
  SELL: 'Vendo',
  SEEK_ITEM: 'Busco',
  OFFER_TUTORING: 'Ofrezco tutoría',
  SEEK_TUTORING: 'Busco tutor',
};
export const categories = {
  BOOKS: 'Libros y apuntes',
  CALCULATORS: 'Calculadoras',
  TECHNOLOGY: 'Tecnología',
  ELECTRONICS: 'Electrónica',
  UNIVERSITY: 'Para la facultad',
  OTHER: 'Otros',
};
export const modalities = { IN_PERSON: 'Presencial', VIRTUAL: 'Virtual', HYBRID: 'Mixta' };
export const methods = { EMAIL: 'Correo electrónico', WHATSAPP: 'WhatsApp', TELEGRAM: 'Telegram' };
export const priceModes = { FIXED: 'Precio fijo', OFFERS: 'Escucho ofertas', FREE: 'Lo regalo' };
export type Intent = keyof typeof intents;
export type Availability = 'ACTIVE' | 'PAUSED' | 'SOLD';
export type Notice = {
  id: string;
  title: string;
  description: string;
  tags?: PublicationTag[];
  intent: Intent;
  category: keyof typeof categories | null;
  condition: string | null;
  delivery: string | null;
  modality: keyof typeof modalities | null;
  schedule: string | null;
  price: number | null;
  priceMode: keyof typeof priceModes | null;
  facultyId: string;
  faculty: { id: string; name?: string; shortName: string };
  authorId: string;
  author: { username: string; displayName: string | null; avatarUrl?: string | null };
  subjects: { subject: { id: string; name: string; code?: string | null } }[];
  photos: { id: string; position: number }[];
  saved: boolean;
  expiresAt: string;
  createdAt?: string;
  status: PublicationStatus;
  availability: Availability;
  reviewReason: string | null;
};
export type EditableNotice = Notice & { contactMethod: keyof typeof methods; contactValue: string };
export type Contact = { method: keyof typeof methods; href: string };
export const tutoringIntent = (intent: Intent) =>
  intent === 'OFFER_TUTORING' || intent === 'SEEK_TUTORING';
export const noticeReviewReason = (reason: string | null) =>
  reason === 'URL_SHORTENER'
    ? 'El aviso tiene un enlace acortado. Lo revisamos antes de publicarlo.'
    : reason === 'RESUBMITTED'
      ? 'El aviso se editó y volvió a revisión.'
      : reason
        ? (priorReviewReasonText[reason as PriorReviewReason] ?? reason)
        : null;
export const noticePath = (id: string) => `/clasificados/${encodeURIComponent(id)}`;
const path = (id: string) => `/classifieds/${encodeURIComponent(id)}`;
export const noticePhoto = (id: string, photoId: string) =>
  `${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1').replace(/\/$/, '')}${path(id)}/photos/${encodeURIComponent(photoId)}`;
export const noticePrice = ({ price, priceMode }: Notice) =>
  priceMode === 'FREE'
    ? 'Gratis'
    : price !== null
      ? new Intl.NumberFormat('es-AR', {
          style: 'currency',
          currency: 'ARS',
          maximumFractionDigits: 0,
        }).format(price)
      : priceMode === 'OFFERS'
        ? 'Escucho ofertas'
        : null;

export const listNotices = async (params: URLSearchParams) =>
  (await api.get<{ items: Notice[]; nextOffset: number | null }>('/classifieds', { params })).data;
export const getNotice = async (id: string) => (await api.get<Notice>(path(id))).data;
export const getEditableNotice = async (id: string) =>
  (await api.get<EditableNotice>(`${path(id)}/edit`)).data;
export const contactNotice = async (id: string) =>
  (await api.post<Contact>(`${path(id)}/contact`)).data;
export const saveNotice = async (id: string, saved: boolean) =>
  (
    await (saved
      ? api.put<{ saved: boolean }>(`${path(id)}/save`)
      : api.delete<{ saved: boolean }>(`${path(id)}/save`))
  ).data;
export const setNoticeAvailability = async (id: string, action: 'pause' | 'renew' | 'sell') =>
  (await api.patch<Notice>(`${path(id)}/availability`, { action })).data;
export const deleteNotice = async (id: string) => {
  await api.delete(path(id));
};
export async function saveNoticeForm(
  id: string | undefined,
  fields: Record<string, unknown>,
  images?: File[],
) {
  const data = images === undefined ? fields : new FormData();
  if (data instanceof FormData) {
    data.append('payload', JSON.stringify(fields));
    for (const file of images ?? []) data.append('images', file);
  }
  const config =
    data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined;
  return (
    await (id
      ? api.patch<Notice>(path(id), data, config)
      : api.post<Notice>('/classifieds', data, config))
  ).data;
}
