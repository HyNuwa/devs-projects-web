import type { Metadata } from 'next';

import { EditEventForm } from '@/components/events/EditEventForm';

export const metadata: Metadata = {
  title: 'Editar evento - DevsProject',
  description: 'Cambiá los datos, las fechas o las imágenes de tu evento',
};

type Props = { params: Promise<{ id: string }> };

export default async function EditarEventoPage({ params }: Props) {
  const { id } = await params;
  return <EditEventForm id={id} />;
}
