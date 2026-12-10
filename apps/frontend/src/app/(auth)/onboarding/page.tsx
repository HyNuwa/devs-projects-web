import type { Metadata } from 'next';
import { OnboardingPage } from '@/components/onboarding/OnboardingPage';
import { safeReturnPath } from '@/lib/auth-return-path';

export const metadata: Metadata = {
  title: '¿Qué estudiás? - DevsProject',
  description: 'Elegí tu carrera y las materias que querés seguir. Podés completarlo después.',
  robots: { index: false, follow: false },
};

export default async function AcademicSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const { redirect } = await searchParams;
  return (
    <OnboardingPage returnPath={safeReturnPath(typeof redirect === 'string' ? redirect : null)} />
  );
}
