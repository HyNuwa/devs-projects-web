import type { Metadata } from 'next';
import { Suspense } from 'react';

import { EventsListing } from '@/components/events/EventsListing';

export const metadata: Metadata = {
  title: 'Eventos - DevsProject',
  description:
    'Charlas, talleres, competencias y lo que organizan los centros de estudiantes de la universidad.',
};

export default function EventosPage() {
  return (
    <Suspense fallback={null}>
      <EventsListing />
    </Suspense>
  );
}
