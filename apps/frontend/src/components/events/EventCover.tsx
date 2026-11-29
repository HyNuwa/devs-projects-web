import { CalendarDays } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import type { EventCategory } from '@/types/events';

import { eventCategoryStyles } from './event-labels';

/**
 * The cover of an evento without flyers (openspec events/publishing «Flyers»):
 * its title on its tipo's color, over the notebook grid. Never a stored file.
 */
export function EventCover({
  category,
  className,
  title,
}: {
  category: EventCategory | null;
  className?: string;
  title: string;
}) {
  const style = category ? eventCategoryStyles[category] : null;
  const Icon = style?.Icon ?? CalendarDays;
  const name = title.trim() || 'Tu evento';
  return (
    <div
      aria-label={`Portada generada: ${name}`}
      className={cn(
        'flex size-full flex-col justify-between bg-secondary bg-[linear-gradient(rgba(2,18,56,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(2,18,56,0.05)_1px,transparent_1px)] bg-[size:22px_22px] p-[18px]',
        className,
      )}
      role="img"
      style={style ? { backgroundColor: style.tint } : undefined}
    >
      <Icon
        aria-hidden="true"
        className="size-[34px]"
        strokeWidth={2}
        style={{ color: style?.ink ?? 'var(--primary)' }}
      />
      <span className="line-clamp-4 font-sans text-[1.4375rem] font-extrabold leading-[1.02] tracking-[-0.04em] break-words text-foreground">
        {name}
      </span>
    </div>
  );
}
