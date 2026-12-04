import Link from 'next/link';

import { Button, EmptyState } from '@/components/ui/shadcn';

export default function ExperienciasMateriaNotFound() {
  return (
    <div className="page-container py-16">
      <EmptyState
        action={
          <Button asChild variant="outline">
            <Link href="/experiencias">Volver a Experiencias</Link>
          </Button>
        }
        description="Esa materia no existe o cambió de código. Buscala desde las experiencias."
        heading="Materia no encontrada"
      />
    </div>
  );
}
