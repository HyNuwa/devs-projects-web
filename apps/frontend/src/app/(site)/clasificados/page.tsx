import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ClassifiedsListing } from '@/components/classifieds/ClassifiedsListing';

export const metadata: Metadata = { title: 'Clasificados - DevsProject' };

export default async function ClasificadosPage() {
  await connection();
  return (
    <Suspense fallback={null}>
      <ClassifiedsListing />
    </Suspense>
  );
}
