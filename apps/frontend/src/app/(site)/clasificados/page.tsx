import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClassifiedsListing } from '@/components/classifieds/ClassifiedsListing';

export const metadata: Metadata = { title: 'Clasificados - DevsProject' };

export default function ClasificadosPage() {
  return (
    <Suspense fallback={null}>
      <ClassifiedsListing />
    </Suspense>
  );
}
