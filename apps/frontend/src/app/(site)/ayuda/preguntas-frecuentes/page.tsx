import type { Metadata } from 'next';
import { FAQ } from '@/components/help/FAQ';

export const metadata: Metadata = {
  title: 'Preguntas frecuentes - DevsProject',
  description:
    'Respuestas sobre cuentas, materiales, experiencias, moderación, clasificados y eventos.',
};

export default function FAQPage() {
  return <FAQ />;
}
