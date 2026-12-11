'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, FileText, MessagesSquare } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import {
  getCourseReviewDiscovery,
  getExamExperienceDiscovery,
  getMaterialDiscovery,
} from '@/lib/discovery-client';
import { useAuthStore } from '@/stores/authStore';

import { HandNote } from './home-ui';

type Counts = { resources: number | null; experiences: number | null };

const formatCount = (value: number) => new Intl.NumberFormat('es-AR').format(value);

/**
 * The counts the API can actually give: public resources, and published reseñas
 * plus finales. A count that fails or is zero is left out; it is never estimated.
 */
export async function readCommunityCounts(): Promise<Counts> {
  const [materials, reviews, exams] = await Promise.allSettled([
    getMaterialDiscovery({ limit: 1 }),
    getCourseReviewDiscovery({ limit: 1 }),
    getExamExperienceDiscovery({ limit: 1 }),
  ]);
  return {
    resources: materials.status === 'fulfilled' ? materials.value.meta.total : null,
    experiences:
      reviews.status === 'fulfilled' && exams.status === 'fulfilled'
        ? reviews.value.meta.total + exams.value.meta.total
        : null,
  };
}

/**
 * The concept's blue community band before the footer: real counts only (no
 * members, which the API does not expose) and a call to join, or to contribute
 * when already signed in. Hidden when no count is available.
 */
export function HomeStatsBand() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const signedIn = useAuthStore((state) => Boolean(state.user));

  useEffect(() => {
    let active = true;
    void readCommunityCounts().then((result) => {
      if (active) setCounts(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    counts?.resources
      ? { Icon: FileText, value: counts.resources, label: 'recursos publicados' }
      : null,
    counts?.experiences
      ? { Icon: MessagesSquare, value: counts.experiences, label: 'experiencias compartidas' }
      : null,
  ].filter((stat): stat is NonNullable<typeof stat> => stat !== null);

  if (stats.length === 0) return null;

  const action = signedIn
    ? { href: '/materiales/nuevo', label: 'Subir material' }
    : { href: '/auth/register', label: 'Sumate a la comunidad' };

  return (
    <section aria-labelledby="home-community-band" className="page-container mt-12 lg:mt-14">
      <div className="flex flex-col gap-6 rounded-[22px] bg-primary px-6 py-7 text-primary-foreground sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-7 lg:px-10">
        <h2 className="sr-only" id="home-community-band">
          La comunidad en números
        </h2>
        <HandNote className="hidden w-40 shrink-0 -rotate-[4deg] text-left text-background lg:block">
          estudiantes de hoy, grandes cosas mañana
        </HandNote>
        <ul className="flex flex-wrap items-center gap-x-8 gap-y-4" role="list">
          {stats.map(({ Icon, label, value }, index) => (
            <li
              className={cn(
                'flex items-center gap-3',
                index > 0 && 'sm:border-l-[1.5px] sm:border-background/30 sm:pl-8',
              )}
              key={label}
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={1.9} />
              <p className="flex flex-col font-sans">
                <span className="text-[1.6875rem] font-extrabold leading-tight tracking-[-0.03em]">
                  {formatCount(value)}
                </span>
                <span className="text-sm font-semibold">{label}</span>
              </p>
            </li>
          ))}
        </ul>
        <Link
          className={cn(
            'inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 self-start rounded-xl bg-lime px-6 font-sans text-[0.96875rem] font-extrabold text-foreground hover:brightness-95 lg:self-auto',
            'outline-none focus-visible:ring-[3px] focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
          )}
          href={action.href}
        >
          {action.label}
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.4} />
        </Link>
        <HandNote className="hidden w-[100px] shrink-0 -rotate-[4deg] text-right text-[1.3125rem] text-background xl:block">
          Entre estudiantes
        </HandNote>
      </div>
    </section>
  );
}
