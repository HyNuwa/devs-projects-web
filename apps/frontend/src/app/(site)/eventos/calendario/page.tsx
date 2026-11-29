import type { Metadata } from 'next';
import { Suspense } from 'react';

import { EventsCalendar } from '@/components/events/EventsCalendar';

export const metadata: Metadata = {
  title: 'Calendario de eventos - DevsProject',
  description: 'El mes de eventos de la universidad, día por día, con los filtros del listado.',
};

export default function EventosCalendarioPage() {
  return (
    <Suspense fallback={null}>
      <EventsCalendar />
    </Suspense>
  );
}
