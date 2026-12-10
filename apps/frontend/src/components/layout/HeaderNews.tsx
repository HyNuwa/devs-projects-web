'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Backpack, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/shadcn/button';
import {
  publicationCount,
  SubjectNewsItems,
  SubjectNewsState,
  useSubjectNews,
} from '@/components/profile/SubjectNews';

/** Mounted with an account/route key by SiteHeader, so private data never crosses sessions. */
export function HeaderNews() {
  const [open, setOpen] = useState(false);
  const news = useSubjectNews(1, 3, { skipAuthRedirect: true });
  const total = news.state.status === 'ready' ? news.state.data.meta.total : 0;
  const close = () => setOpen(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) news.retry();
        setOpen(next);
      }}
    >
      <Dialog.Trigger asChild>
        <button
          aria-label={total > 0 ? `Novedades, ${publicationCount(total)}` : 'Novedades'}
          className="relative inline-grid size-11 shrink-0 place-items-center rounded-xl border-[1.5px] border-foreground bg-card text-foreground outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=open]:border-primary"
          type="button"
        >
          <Backpack aria-hidden="true" className="size-[21px]" />
          {total > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -top-2 -right-2 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-background bg-destructive px-1 text-xs font-extrabold text-primary-foreground"
            >
              {total > 99 ? '99+' : total}
            </span>
          ) : null}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/25 lg:bg-transparent" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-[1.5px] border-foreground bg-card font-sans text-foreground shadow-pop outline-none lg:inset-x-auto lg:top-20 lg:right-[max(2rem,calc((100vw-1312px)/2))] lg:bottom-auto lg:max-h-[calc(100dvh-6rem)] lg:w-[440px] lg:rounded-2xl lg:max-xl:top-32 lg:max-xl:max-h-[calc(100dvh-9rem)]">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line p-4">
            <div className="grid gap-1">
              <Dialog.Title className="text-2xl font-extrabold tracking-[-0.03em]">
                Novedades
              </Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                Publicaciones nuevas de tus materias seguidas.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button aria-label="Cerrar novedades" size="icon" variant="ghost">
                <X aria-hidden="true" className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
            <SubjectNewsState state={news.state} retry={news.retry} compact onNavigate={close}>
              {({ data }) => <SubjectNewsItems items={data} compact onNavigate={close} />}
            </SubjectNewsState>
          </div>
          <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button asChild className="w-full" variant="outline">
              <Link href="/mi-espacio/novedades" onClick={close}>
                Ver todas las novedades <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
