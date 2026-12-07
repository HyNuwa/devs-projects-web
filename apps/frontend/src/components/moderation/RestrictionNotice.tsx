'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/shadcn';

import { cn } from '@/components/ui/shadcn/utils';
import { useAccountRestriction } from '@/hooks/useAccountRestriction';

/**
 * The explanation shown where a silenced or suspended account cannot act, so nobody
 * fills in a form they cannot submit (openspec moderation/sanctions).
 */
export function RestrictionNotice({ className }: { className?: string }) {
  const { message, restriction } = useAccountRestriction();
  if (!message) return null;
  return (
    <div
      className={cn(
        'grid gap-3 rounded-xl border-[1.5px] border-foreground bg-card p-4 font-sans text-sm text-foreground',
        className,
      )}
      role="alert"
    >
      <div className="flex items-center gap-2 font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
        <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
        CUENTA RESTRINGIDA
      </div>
      <p className="font-bold">{message}</p>
      {restriction?.reason ? (
        <p className="leading-relaxed text-muted-foreground">{restriction.reason}</p>
      ) : null}
      <div>
        <Button asChild variant="outline">
          <Link href="/normas">Leer las normas</Link>
        </Button>
      </div>
    </div>
  );
}
