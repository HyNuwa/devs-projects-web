'use client';

import { cn } from '@/components/ui/shadcn/utils';

import styles from './EventMobileDock.module.css';

/** Next resets document scrolling; this opt-in scrollport also needs its route entry reset. */
function enterEventScrollport(dock: HTMLDivElement | null) {
  const scrollport = dock?.closest('main#main-content')?.parentElement;
  if (!scrollport || getComputedStyle(scrollport).overflowY !== 'auto') return;
  scrollport.scrollTop = 0;
  if (window.location.hash === '#event-actions') {
    document.getElementById('event-actions')?.scrollIntoView({ block: 'start' });
  }
}

/** Reserve a real viewport lane above the BottomBar, including its raised upload target. */
export function EventMobileDock({
  children,
  className,
  mode,
}: {
  children: React.ReactNode;
  className?: string;
  mode: 'list' | 'detail';
}) {
  return (
    <div
      aria-label={mode === 'list' ? 'Crear evento' : 'Acciones rápidas del evento'}
      className={cn(
        'fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-30 h-[72px] border-t-[1.5px] border-line bg-background p-3',
        styles[mode],
        mode === 'list'
          ? 'flex justify-end sm:hidden'
          : 'min-[900px]:static min-[900px]:h-auto min-[900px]:border-0 min-[900px]:bg-transparent min-[900px]:p-0',
        className,
      )}
      data-event-dock={mode}
      ref={enterEventScrollport}
      role="group"
    >
      {children}
    </div>
  );
}
