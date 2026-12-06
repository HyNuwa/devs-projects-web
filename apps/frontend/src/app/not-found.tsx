import Link from 'next/link';
import { BookOpen, Home, PencilLine, Search, Tag } from 'lucide-react';

import { Illustration, focusRing } from '@/components/home/home-ui';

import { BottomBar } from '@/components/layout/BottomBar';
import { MainContent } from '@/components/layout/MainContent';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { Button } from '@/components/ui/shadcn/button';

// Unknown URLs render outside every route group, so this page brings the full shell.
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col pb-[calc(62px+env(safe-area-inset-bottom))] lg:pb-0">
      <SiteHeader />
      <MainContent className="page-container grid items-center gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10 lg:py-16">
        <div>
          <p className="flex flex-wrap items-center gap-3 text-sm font-bold text-link">
            <span className="rounded-lg border-[1.5px] border-foreground bg-secondary px-3 py-2">
              404
            </span>
            Página no encontrada
          </p>
          <h1 className="mt-5 text-balance text-[2.75rem] font-extrabold leading-[0.96] tracking-[-0.05em] sm:text-6xl xl:text-[4.75rem]">
            Esta página se fue a rendir y <span className="text-link">no volvió</span>
            <span aria-hidden="true" className="text-orange">
              .
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
            Puede que el enlace esté mal escrito o que el material ya no esté publicado.
          </p>
          <form
            action="/buscar"
            method="get"
            role="search"
            className="mt-7 flex max-w-2xl items-center gap-3 rounded-2xl border-2 border-foreground bg-card p-2 sm:pl-4"
          >
            <Search aria-hidden="true" className="hidden size-5 shrink-0 sm:block" />
            <label htmlFor="not-found-search" className="sr-only">
              Buscar una materia, un parcial o un tema
            </label>
            <input
              id="not-found-search"
              type="search"
              name="q"
              placeholder="Buscá una materia o un tema"
              className={`min-h-11 min-w-0 flex-1 rounded-sm border-b border-foreground bg-card px-2 text-base placeholder:text-muted-foreground ${focusRing}`}
            />
            <Button type="submit" className="rounded-sm">
              Buscar
            </Button>
          </form>
          <nav aria-label="Destinos sugeridos" className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-muted-foreground">O andá a:</span>
            {[
              { label: 'Materias', href: '/universidades', icon: BookOpen },
              { label: 'Experiencias', href: '/experiencias', icon: PencilLine },
              { label: 'Clasificados', href: '/clasificados', icon: Tag },
              { label: 'Inicio', href: '/', icon: Home },
            ].map(({ label, href, icon: Icon }) => (
              <Button asChild variant="outline" key={href}>
                <Link href={href}>
                  <Icon aria-hidden="true" className="size-4 text-link" />
                  {label}
                </Link>
              </Button>
            ))}
          </nav>
        </div>
        <Illustration
          name="gatoMapa"
          sizes="(min-width: 1024px) 400px, 220px"
          className="mx-auto h-auto w-56 lg:w-full"
          preload
        />
      </MainContent>
      <SiteFooter />
      <BottomBar />
    </div>
  );
}
