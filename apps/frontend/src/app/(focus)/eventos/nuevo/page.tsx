import type { Metadata } from 'next';

import { NewEventForm } from '@/components/events/NewEventForm';

export const metadata: Metadata = {
  title: 'Crear evento - DevsProject',
  description: 'Publicá una charla, un taller, un torneo o un repaso de la vida universitaria',
};

export default function NuevoEventoPage() {
  return <NewEventForm />;
}
