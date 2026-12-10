import type { Metadata } from 'next';
import { NewsPage } from '@/components/profile/NewsPage';

export const metadata: Metadata = {
  title: 'Novedades | DevsProject',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <NewsPage />;
}
