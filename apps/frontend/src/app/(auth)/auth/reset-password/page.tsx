import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { LoadingState } from '@/components/ui/shadcn/state';

export const metadata: Metadata = {
  title: 'Restablecer contraseña - DevsProject',
  description: 'Restablece tu contraseña en DevsProject',
};

function ResetPasswordFallback() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8">
      <LoadingState heading="Preparando el enlace" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
