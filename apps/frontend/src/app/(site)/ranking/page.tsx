import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { RankingPage } from '@/components/ranking/RankingPage';

export const metadata: Metadata = {
  title: 'Rankings - DevsProject',
  description:
    'Quién más ayudó este mes en cada carrera y las leyendas de cada facultad de DevsProject.',
};

export default async function Page() {
  await connection();
  return (
    <Suspense fallback={null}>
      <RankingPage />
    </Suspense>
  );
}
