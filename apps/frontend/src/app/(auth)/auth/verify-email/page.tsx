import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VerifyEmail } from '@/components/auth/VerifyEmail';
import { LoadingState } from '@/components/ui/shadcn/state';

export const metadata: Metadata = {
  title: 'Verificar email - DevsProject',
  description: 'Verifica tu email en DevsProject',
};

function VerifyEmailFallback() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8">
      <LoadingState heading="Verificando tu email" />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailFallback />}>
      <VerifyEmail />
    </Suspense>
  );
}
