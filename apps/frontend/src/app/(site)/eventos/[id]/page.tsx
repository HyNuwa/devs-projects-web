import type { Metadata } from 'next';

import { EventFicha } from '@/components/events/EventFicha';

export const metadata: Metadata = {
  title: 'Evento - DevsProject',
  description: 'Fecha, lugar, inscripción y quién organiza un evento de la universidad.',
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
};

export default async function EventoPage({ params, searchParams }: Props) {
  const [{ id }, { date }] = await Promise.all([params, searchParams]);
  const dateId = Array.isArray(date) ? date[0] : date;
  return <EventFicha dateId={dateId} id={id} key={`${id}:${dateId ?? ''}`} />;
}
