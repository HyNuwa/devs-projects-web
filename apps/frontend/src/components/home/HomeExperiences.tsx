'use client';

import { useEffect, useState } from 'react';

import { ExperienceCard, type ExperienceCardEntry } from '@/components/experiences/ExperienceCard';
import { cn } from '@/components/ui/shadcn/utils';
import { getExperiencesOverview } from '@/lib/experiences-client';

import { SectionHeader } from './home-ui';

const HOME_LIMIT = 3;

function toCardEntry(entry: ExperienceCardEntry): ExperienceCardEntry {
  return entry.kind === 'review'
    ? { kind: 'review', review: entry.review }
    : { kind: 'exam', exam: entry.exam };
}

/**
 * «Experiencias de estudiantes» from the concept: the latest published reseñas and
 * finales as the shared experiencia card (three on wide screens, one on phones).
 * Nothing is shown while loading, without experiencias or when the API fails.
 */
export function HomeExperiences() {
  const [entries, setEntries] = useState<ExperienceCardEntry[] | null>(null);
  const [now] = useState(() => new Date());

  useEffect(() => {
    let active = true;
    getExperiencesOverview({})
      .then((overview) => {
        if (active) setEntries(overview.recent.slice(0, HOME_LIMIT).map(toCardEntry));
      })
      .catch(() => {
        if (active) setEntries([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!entries || entries.length === 0) return null;

  return (
    <section aria-labelledby="home-experiences" className="page-container mt-12 lg:mt-[46px]">
      <SectionHeader
        eyebrow="Voz de la comunidad"
        id="home-experiences"
        more={{ href: '/experiencias', label: 'Ver todas' }}
        subtitle="Cómo les fue a otros en la misma materia."
        title="Experiencias de estudiantes"
      />
      <ul className="mt-[22px] grid gap-4 md:grid-cols-2 lg:grid-cols-3" role="list">
        {entries.map((entry, index) => (
          <li
            className={cn('flex', index > 0 && 'hidden md:flex', index > 1 && 'md:hidden lg:flex')}
            key={entry.kind === 'review' ? entry.review.id : entry.exam.id}
          >
            <ExperienceCard className="w-full" entry={entry} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
