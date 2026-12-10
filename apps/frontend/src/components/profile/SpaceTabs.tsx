'use client';

import Link from 'next/link';
import { Backpack, FileText, Settings, TrendingUp, UserRound } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import { useAuthStore } from '@/stores/authStore';

export const spaceControl =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-[1.5px] border-foreground bg-card px-4 text-sm font-bold text-foreground touch-manipulation outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring';

export function SpaceTabs({
  active,
  className,
}: {
  active: 'mochila' | 'profile' | 'progress' | 'contributions' | 'settings' | 'news';
  className?: string;
}) {
  const user = useAuthStore((state) => state.user);
  return (
    <nav
      aria-label="Mi espacio"
      className={cn(
        'grid grid-cols-2 items-center gap-2 rounded-xl sm:flex sm:flex-wrap border-[1.5px] border-foreground bg-card p-2 font-sans',
        className,
      )}
    >
      <span className="hidden px-3 text-sm sm:block font-extrabold text-muted-foreground">
        MI ESPACIO
      </span>
      <Link
        aria-current={active === 'mochila' ? 'page' : undefined}
        className={cn(
          spaceControl,
          'border-transparent',
          active === 'mochila' && 'bg-primary text-primary-foreground',
        )}
        href="/mi-espacio/mochila"
      >
        <Backpack aria-hidden="true" className="size-4" />
        Mochila
      </Link>
      {user ? (
        <Link
          aria-current={active === 'profile' ? 'page' : undefined}
          className={cn(
            spaceControl,
            'border-transparent',
            active === 'profile' && 'bg-primary text-primary-foreground',
          )}
          href={`/usuarios/${encodeURIComponent(user.username)}`}
        >
          <UserRound aria-hidden="true" className="size-4" />
          Mi perfil
        </Link>
      ) : null}
      <Link
        aria-current={active === 'progress' ? 'page' : undefined}
        className={cn(
          spaceControl,
          'border-transparent',
          active === 'progress' && 'bg-primary text-primary-foreground',
        )}
        href="/mi-espacio/progreso"
      >
        <TrendingUp aria-hidden="true" className="size-4" />
        Tu progreso
      </Link>
      <Link
        aria-current={active === 'contributions' ? 'page' : undefined}
        className={cn(
          spaceControl,
          'border-transparent',
          active === 'contributions' && 'bg-primary text-primary-foreground',
        )}
        href="/mi-espacio/aportes"
      >
        <FileText aria-hidden="true" className="size-4" />
        Mis aportes
      </Link>
      <Link
        aria-current={active === 'settings' ? 'page' : undefined}
        className={cn(
          spaceControl,
          'border-transparent',
          active === 'settings' && 'bg-primary text-primary-foreground',
        )}
        href="/mi-espacio/configuracion"
      >
        <Settings aria-hidden="true" className="size-4" />
        Configuración
      </Link>
    </nav>
  );
}
