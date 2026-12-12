import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { EventsCalendar } from '@/components/events/EventsCalendar';

export const metadata: Metadata = {
  title: 'Calendario de eventos - DevsProject',
  description: 'El mes de eventos de la universidad, día por día, con los filtros del listado.',
};

export default async function EventosCalendarioPage() {
  await connection();
  return (
    <Suspense fallback={null}>
      <EventsCalendar />
    </Suspense>
  );
}
