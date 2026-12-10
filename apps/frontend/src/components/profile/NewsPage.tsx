'use client';

import { ArrowLeft, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AuthGuard } from '@/components/auth/AuthGuard';
import { Button, PageTitle } from '@/components/ui/shadcn';
import { MOCHILA_SUBJECTS_CHANGED } from '@/lib/mochila-news-client';
import { useAuthStore } from '@/stores/authStore';
import { SpaceTabs } from './SpaceTabs';
import {
  publicationCount,
  SubjectNewsItems,
  SubjectNewsState,
  useSubjectNews,
} from './SubjectNews';

function NewsResults({
  page,
  onPage,
  focusOnLoad,
}: {
  page: number;
  onPage: (page: number) => void;
  focusOnLoad: boolean;
}) {
  const news = useSubjectNews(page, 12);
  const heading = useRef<HTMLHeadingElement>(null);
  const outOfRange =
    news.state.status === 'ready' && page > Math.max(1, news.state.data.meta.totalPages);
  useEffect(() => {
    if (outOfRange) onPage(1);
    else if (focusOnLoad && news.state.status === 'ready') heading.current?.focus();
  }, [outOfRange, onPage, focusOnLoad, news.state.status]);
  return (
    <section
      aria-labelledby="subject-news-title"
      className="min-w-0 rounded-2xl border-[1.5px] border-foreground bg-card p-2 sm:p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:px-6">
        <h2
          className="rounded text-xl font-extrabold tracking-[-0.03em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          id="subject-news-title"
          ref={heading}
          tabIndex={-1}
        >
          Tus materias
        </h2>
        {news.state.status === 'ready' ? (
          <span className="rounded-lg bg-secondary px-3 py-2 text-sm font-bold">
            {publicationCount(news.state.data.meta.total)}
          </span>
        ) : null}
      </div>
      <SubjectNewsState state={outOfRange ? { status: 'loading' } : news.state} retry={news.retry}>
        {({ data, meta }) => (
          <>
            <SubjectNewsItems items={data} />
            {meta.totalPages > 1 ? (
              <nav
                aria-label="Páginas de novedades"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4"
              >
                <Button
                  disabled={meta.page <= 1}
                  onClick={() => onPage(meta.page - 1)}
                  variant="outline"
                >
                  Anterior
                </Button>
                <span className="text-sm" aria-live="polite">
                  Página {meta.page} de {meta.totalPages}
                </span>
                <Button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => onPage(meta.page + 1)}
                  variant="outline"
                >
                  Siguiente
                </Button>
              </nav>
            ) : null}
          </>
        )}
      </SubjectNewsState>
    </section>
  );
}

function PrivateNewsPage() {
  const [view, setView] = useState({ page: 1, revision: 0 });
  useEffect(() => {
    const refresh = () => setView(({ revision }) => ({ page: 1, revision: revision + 1 }));
    window.addEventListener(MOCHILA_SUBJECTS_CHANGED, refresh);
    return () => window.removeEventListener(MOCHILA_SUBJECTS_CHANGED, refresh);
  }, []);
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-12 font-sans lg:px-10 xl:px-16">
      <SpaceTabs active="news" />
      <div className="py-6 sm:py-9">
        <Link
          className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-link outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          href="/mi-espacio/mochila"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Mi mochila
        </Link>
        <PageTitle className="text-5xl sm:text-7xl" lead="Novedades" />
        <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
          Lo nuevo en las materias que seguís, en un solo lugar.
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_296px]">
        <NewsResults
          key={`${view.page}:${view.revision}`}
          page={view.page}
          focusOnLoad={view.revision > 0}
          onPage={(page) => setView(({ revision }) => ({ page, revision: revision + 1 }))}
        />
        <aside
          aria-labelledby="news-explainer-title"
          className="grid gap-4 rounded-2xl border-[1.5px] border-foreground bg-secondary p-5 sm:p-6"
        >
          <h2 className="text-xl font-extrabold tracking-[-0.03em]" id="news-explainer-title">
            Qué aparece acá
          </h2>
          <p className="text-sm leading-relaxed">
            Materiales, reseñas de cursada y experiencias de final de las materias que seguís.
          </p>
          <p className="text-sm leading-relaxed">
            Ves publicaciones nuevas desde tu última visita a cada materia. Abrir este panel o esta
            página no las marca como vistas.
          </p>
          <Button asChild variant="outline">
            <Link href="/mi-espacio/mochila">Administrar mis materias</Link>
          </Button>
          <p className="flex items-start gap-2 border-t border-foreground/20 pt-4 text-sm leading-relaxed">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Tu mochila y tus materias seguidas son privadas: solo las ves vos.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function NewsPage() {
  const user = useAuthStore((state) => state.user);
  return <AuthGuard>{user ? <PrivateNewsPage key={user.id} /> : null}</AuthGuard>;
}
