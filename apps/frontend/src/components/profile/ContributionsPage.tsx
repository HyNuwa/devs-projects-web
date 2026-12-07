'use client';

import Link from 'next/link';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Button, PageTitle } from '@/components/ui/shadcn';
import { MySubmissions } from './MySubmissions';
import { SpaceTabs } from './SpaceTabs';

export function ContributionsPage() {
  return (
    <AuthGuard>
      <article className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 pt-6 pb-16 font-sans sm:px-8 xl:px-16">
        <SpaceTabs active="contributions" />
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <PageTitle lead="Mis" accent="aportes" />
            <p className="mt-4 text-muted-foreground">
              Todo lo que subiste y publicaste, con su estado. Solo lo ves vos.
            </p>
          </div>
          <Button asChild>
            <Link href="/materiales/nuevo">Subir material</Link>
          </Button>
        </header>
        <MySubmissions />
      </article>
    </AuthGuard>
  );
}
