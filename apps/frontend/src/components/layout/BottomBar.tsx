'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/components/ui/shadcn/utils';

import { currentDestination, primaryDestinations, uploadDestination } from './navigation';

// The canvas puts the emphasized Subir button in the middle of the bar. The bar
// keeps its own destinations and never gains Eventos (openspec frontend/app-shell).
const [inicio, ...rest] = primaryDestinations.filter(({ id }) => id !== 'eventos');
const items = [inicio, rest[0], uploadDestination, ...rest.slice(1)];

export function BottomBar() {
  const current = currentDestination(usePathname());

  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-foreground bg-card pb-[env(safe-area-inset-bottom)] font-sans lg:hidden"
    >
      <ul className="mx-auto grid h-[60px] max-w-xl grid-cols-[1fr_1fr_56px_1.5fr_1.5fr] items-start">
        {items.map(({ href, icon: Icon, id, label }) => {
          const isCurrent = current === id;

          if (id === 'subir') {
            return (
              <li className="flex min-w-0 justify-center" key={id}>
                <Link
                  aria-current={isCurrent ? 'page' : undefined}
                  aria-label="Subir material"
                  className="-mt-[22px] flex min-h-11 min-w-11 touch-manipulation flex-col items-center gap-1 rounded-2xl text-xs font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  href={href}
                >
                  <span className="grid size-[52px] place-items-center rounded-2xl border-[1.5px] border-foreground bg-primary text-primary-foreground shadow-pop">
                    <Icon aria-hidden="true" className="size-6" strokeWidth={2.3} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          }

          return (
            <li className="flex min-w-0 flex-1" key={id}>
              <Link
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-11 min-w-11 flex-1 touch-manipulation flex-col items-center gap-1 pt-2 text-xs outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring',
                  isCurrent ? 'font-extrabold text-primary' : 'font-semibold text-muted-foreground',
                )}
                href={href}
              >
                {isCurrent ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-0 h-[3px] w-[26px] -translate-x-1/2 rounded-b-[3px] bg-primary"
                  />
                ) : null}
                <Icon aria-hidden="true" className="size-[22px]" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
