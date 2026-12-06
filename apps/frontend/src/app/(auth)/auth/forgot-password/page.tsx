import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';
import { LoadingState } from '@/components/ui/shadcn/state';

export const metadata: Metadata = {
  title: 'Recuperar contraseña - DevsProject',
  description: 'Recupera tu contraseña en DevsProject',
};

function ForgotPasswordFallback() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8">
      <LoadingState heading="Preparando la recuperación" />
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<ForgotPasswordFallback />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
