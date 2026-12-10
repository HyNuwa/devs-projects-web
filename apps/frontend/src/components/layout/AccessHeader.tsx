'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useSelectedLayoutSegments } from 'next/navigation';

import { Button } from '@/components/ui/shadcn/button';
import { authHrefForReturnPath } from '@/lib/auth-return-path';

import { BrandMark } from './BrandMark';

function AccessAction({ onRegister }: { onRegister: boolean }) {
  const searchParams = useSearchParams();
  const destination = onRegister ? '/auth/login' : '/auth/register';

  return (
    <Button
      asChild
      className="border-foreground text-sm touch-manipulation"
      size="sm"
      variant="outline"
    >
      <Link href={authHrefForReturnPath(destination, searchParams.get('redirect'))}>
        {onRegister ? 'Ingresar' : 'Crear cuenta'}
      </Link>
    </Button>
  );
}

/** Reduced header for /auth/**: the logo and a link to the complementary access action. */
export function AccessHeader() {
  const segments = useSelectedLayoutSegments();
  const onRegister = segments.includes('register');

  return (
    <header className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-3 px-4 lg:h-[68px] lg:px-10 xl:px-16">
      <BrandMark />
      {segments.includes('onboarding') ? null : (
        <div className="flex items-center gap-3.5 text-sm font-semibold text-foreground/80">
          <span className="hidden sm:inline">
            {onRegister ? '¿Ya tenés cuenta?' : '¿No tenés cuenta?'}
          </span>
          <Suspense fallback={<span aria-hidden="true" className="h-8 w-24" />}>
            <AccessAction onRegister={onRegister} />
          </Suspense>
        </div>
      )}
    </header>
  );
}
