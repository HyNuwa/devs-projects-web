'use client';

import { FileText, GraduationCap, MessageSquareText } from 'lucide-react';
import Link from 'next/link';
import { useCallback } from 'react';

import { Button, EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import {
  getMochilaNews,
  MOCHILA_SUBJECTS_CHANGED,
  type MochilaNewsItem,
} from '@/lib/mochila-news-client';
import type { Paginated } from '@/types/material';
import { usePrivateRead, type Remote } from './private-space-read';

const presentation = {
  MATERIAL: { label: 'Material', Icon: FileText, color: 'bg-secondary' },
  COURSE_REVIEW: { label: 'Cursada', Icon: MessageSquareText, color: 'bg-pastel-pink' },
  EXAM_EXPERIENCE: { label: 'Final', Icon: GraduationCap, color: 'bg-pastel-green' },
};

const dates = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Argentina/Jujuy',
});

function destination(item: MochilaNewsItem) {
  const id = encodeURIComponent(item.id);
  if (item.kind === 'MATERIAL') return `/buscar?archivo=${id}`;
  return `/${item.kind === 'COURSE_REVIEW' ? 'resenas' : 'finales'}/${id}`;
}

export function publicationCount(total: number) {
  return `${total} ${total === 1 ? 'publicación nueva' : 'publicaciones nuevas'}`;
}

export function useSubjectNews(
  page = 1,
  limit: 3 | 12 = 3,
  { skipAuthRedirect = false }: { skipAuthRedirect?: boolean } = {},
) {
  const load = useCallback(
    () => getMochilaNews(page, limit, { skipAuthRedirect }),
    [page, limit, skipAuthRedirect],
  );
  return usePrivateRead(load, MOCHILA_SUBJECTS_CHANGED);
}

export function SubjectNewsItems({
  items,
  onNavigate,
  compact = false,
}: {
  items: MochilaNewsItem[];
  onNavigate?: () => void;
  compact?: boolean;
}) {
  return (
    <ul aria-label="Publicaciones nuevas" className="divide-y divide-line">
      {items.map((item) => {
        const { Icon, label, color } = presentation[item.kind];
        return (
          <li key={`${item.kind}:${item.id}`}>
            <Link
              className={cn(
                'group flex min-h-11 items-start gap-3 rounded-lg p-4 text-foreground outline-none hover:bg-secondary/50 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset sm:gap-4',
                !compact && 'sm:p-6',
              )}
              href={destination(item)}
              onClick={onNavigate}
            >
              <span
                className={cn(
                  'grid size-10 shrink-0 place-items-center rounded-xl border-[1.5px] border-foreground',
                  color,
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="grid min-w-0 flex-1 gap-1.5">
                <span className="text-xs font-bold text-muted-foreground">{label}</span>
                <span
                  className={cn(
                    'font-extrabold break-words group-hover:text-link',
                    compact ? 'text-sm' : 'text-base sm:text-lg',
                  )}
                >
                  {item.title}
                </span>
                <span className="text-sm break-words text-muted-foreground">
                  {item.subject.name}
                </span>
                <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                  {dates.format(new Date(item.createdAt))}
                </time>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function SubjectNewsState({
  state,
  retry,
  compact = false,
  onNavigate,
  children,
}: {
  state: Remote<Paginated<MochilaNewsItem>>;
  retry: () => void;
  compact?: boolean;
  onNavigate?: () => void;
  children: (data: Paginated<MochilaNewsItem>) => React.ReactNode;
}) {
  if (state.status === 'loading') return <LoadingState heading="Cargando novedades" />;
  if (state.status === 'error')
    return (
      <ErrorState
        className={compact ? 'sm:flex-col sm:items-center sm:text-center' : undefined}
        heading="No pudimos cargar tus novedades"
        description="Tus materias siguen guardadas. Revisá tu conexión y probá de nuevo."
        action={
          <Button onClick={retry} variant="outline">
            Reintentar
          </Button>
        }
      />
    );
  if (state.data.data.length === 0)
    return (
      <EmptyState
        heading="Estás al día con tus materias"
        description="Seguí materias desde tu mochila. Acá aparecen sus publicaciones nuevas desde tu última visita a cada materia."
        action={
          <Button asChild variant="outline">
            <Link href="/mi-espacio/mochila" onClick={onNavigate}>
              Ir a mi mochila
            </Link>
          </Button>
        }
      />
    );
  return children(state.data);
}
