import { connection } from 'next/server';
import { UniversitiesView } from '@/components/browse/UniversitiesView';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { getUniversities } from '@/lib/catalog-client';
import { MaterialUploadDialog } from '@/components/materials/MaterialUploadDialog';

export default async function InterceptedMaterialUpload({
  searchParams,
}: {
  searchParams: Promise<{ subjectId?: string | string[] }>;
}) {
  // The catalog needs a live API; never fetch it while prerendering the slot.
  await connection();
  const universities = (await getUniversities()) ?? [];
  const { subjectId } = await searchParams;
  return (
    <MaterialUploadDialog
      intercepted
      fallbackBackground={
        <>
          <SiteHeader />
          <UniversitiesView universities={universities} />
        </>
      }
      initialSubjectId={typeof subjectId === 'string' ? subjectId : undefined}
    />
  );
}
