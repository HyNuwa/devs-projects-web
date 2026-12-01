import type { Metadata } from 'next';
import { ReviewForm } from '@/components/experiences/forms/ReviewForm';

export const metadata: Metadata = {
  title: 'Reseñar cursada - DevsProject',
  description: 'Compartí tu experiencia cursando esta materia',
};

export default function ResenarPage() {
  return <ReviewForm />;
}
