'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { Role } from '@/types/auth';
import { loginHrefForCurrentLocation } from '@/lib/auth-return-path';
import { ErrorState, LoadingState } from '@/components/ui/shadcn';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: Role[];
}

export function AuthGuard({ children, allowedRoles }: AuthGuardProps) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(loginHrefForCurrentLocation());
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return <LoadingState heading="Comprobando tu sesión" />;
  }

  if (!user) {
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <ErrorState
        kind="permission"
        context="SIN PERMISO"
        heading="Acceso denegado"
        description="No tienes permisos para acceder a esta página."
      />
    );
  }

  return <>{children}</>;
}
