import type { Metadata } from 'next';
import { connection } from 'next/server';
import { MaterialUploadDialog } from '@/components/materials/MaterialUploadDialog';
import { UniversitiesView } from '@/components/browse/UniversitiesView';
import { getUniversities } from '@/lib/catalog-client';

export const metadata: Metadata = {
  title: 'Subir Material - DevsProject',
  description: 'Comparte apuntes, libros y presentaciones con la comunidad',
};

export default async function NuevoMaterialPage({
  searchParams,
}: {
  searchParams: Promise<{ subjectId?: string | string[] }>;
}) {
  await connection();
  const universities = (await getUniversities()) ?? [];
  const { subjectId } = await searchParams;
  return (
    <>
      <UniversitiesView universities={universities} />
      <MaterialUploadDialog
        initialSubjectId={typeof subjectId === 'string' ? subjectId : undefined}
      />
    </>
  );
}
