'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CircleDollarSign,
  Laptop,
  PlusCircle,
  Search,
  UserRound,
} from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import {
  listNotices,
  modalities,
  noticePath,
  noticePrice,
  type Notice,
} from '@/lib/classifieds-client';
import { useUbicacionStore } from '@/stores/ubicacionStore';

import { HandNote, Illustration, SectionEyebrow, cardActionClassName, focusRing } from './home-ui';

const HOME_LIMIT = 4;
const findTutorHref = '/clasificados?tab=tutoring&intent=OFFER_TUTORING';
const publishHref = '/clasificados/nuevo';

const primaryAction = cn(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-foreground bg-primary px-5 font-sans text-[0.9375rem] font-bold text-primary-foreground hover:bg-primary/90',
  focusRing,
);
const secondaryAction = cn(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-foreground bg-card px-5 font-sans text-[0.9375rem] font-bold text-foreground hover:bg-secondary',
  focusRing,
);

/**
 * One tutoría aviso: who publishes it, what it offers or asks, its materias, price,
 * modality and schedule. Per the classifieds decisions (audit C2) it never shows
 * stars, ratings or review counts.
 */
function TutoringCard({ notice }: { notice: Notice }) {
  const offers = notice.intent === 'OFFER_TUTORING';
  const name = notice.author.displayName ?? notice.author.username;
  const price = noticePrice(notice);
  const details = [
    price ? { Icon: CircleDollarSign, text: price } : null,
    notice.modality ? { Icon: Laptop, text: modalities[notice.modality] } : null,
    notice.schedule ? { Icon: CalendarDays, text: notice.schedule } : null,
  ].filter((detail): detail is NonNullable<typeof detail> => detail !== null);

  return (
    <article className="flex h-full flex-col rounded-[15px] border-[1.5px] border-foreground bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden="true"
          className="flex size-[52px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-foreground bg-pastel-blue"
        >
          <UserRound className="size-6 text-foreground" strokeWidth={1.8} />
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[7px] border-[1.5px] px-2 py-0.5 font-sans text-xs font-bold',
            offers
              ? 'border-success bg-pastel-green text-success-ink'
              : 'border-[#F2B47A] bg-pastel-orange text-orange-ink',
          )}
        >
          <span
            aria-hidden="true"
            className={cn('block size-[7px] rounded-full', offers ? 'bg-success' : 'bg-orange')}
          />
          {offers ? 'Ofrece tutoría' : 'Busca tutor'}
        </span>
      </div>
      <p className="mt-2.5 truncate font-sans text-[0.9375rem] font-extrabold tracking-[-0.02em] text-foreground">
        {name}
      </p>
      <h3 className="mt-1.5 font-sans text-[0.9375rem] font-extrabold leading-tight tracking-[-0.025em] text-link">
        {notice.title}
      </h3>
      {!offers && notice.description ? (
        <p className="mt-2 line-clamp-3 font-sans text-[0.8125rem] font-medium leading-snug text-secondary-foreground">
          “{notice.description}”
        </p>
      ) : null}
      {notice.subjects.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" role="list">
          {notice.subjects.slice(0, 3).map(({ subject }) => (
            <li
              className="rounded-md bg-secondary px-2 py-1 font-sans text-xs font-semibold text-link"
              key={subject.id}
            >
              {subject.name}
            </li>
          ))}
        </ul>
      ) : null}
      {details.length > 0 ? (
        <ul
          className="mt-3 flex flex-col gap-1.5 border-t-[1.5px] border-line pt-2.5 font-sans text-xs font-semibold text-secondary-foreground"
          role="list"
        >
          {details.map(({ Icon, text }) => (
            <li className="flex items-center gap-1.5" key={text}>
              <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} />
              <span className="truncate">{text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        aria-label={`${offers ? 'Ver perfil' : 'Ver propuesta'}: ${notice.title}`}
        className={cn(cardActionClassName, 'mt-auto w-full')}
        href={noticePath(notice.id)}
      >
        {offers ? 'Ver perfil' : 'Ver propuesta'}
        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
      </Link>
    </article>
  );
}

/** «¿Necesitás ayuda?», the blue card that closes the row. */
function HelpCard() {
  return (
    <aside
      aria-labelledby="home-help-card"
      className="relative flex min-h-[260px] flex-col overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-blue p-[18px]"
    >
      <h3
        className="font-sans text-[1.4375rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-foreground"
        id="home-help-card"
      >
        ¿Necesitás <br />
        ayuda?
      </h3>
      <p className="mt-2.5 max-w-[178px] font-sans text-[0.8125rem] font-medium leading-snug text-foreground">
        Conectate con estudiantes que pueden acompañarte en tu camino.
      </p>
      <Link
        className={cn(primaryAction, 'relative z-10 mt-3.5 text-[0.8125rem]')}
        href={findTutorHref}
      >
        <Search aria-hidden="true" className="size-4" strokeWidth={2.2} />
        Buscar tutor
      </Link>
      <Link
        className={cn(secondaryAction, 'relative z-10 mt-2 text-[0.8125rem]')}
        href={publishHref}
      >
        <PlusCircle aria-hidden="true" className="size-4" strokeWidth={2.2} />
        Publicar tutoría
      </Link>
      <HandNote className="mt-3.5 w-[104px] -rotate-[4deg] text-left text-lg">
        juntos llegamos más lejos ☺
      </HandNote>
      <Illustration
        className="pointer-events-none absolute -bottom-2.5 -right-3.5 h-auto w-[104px]"
        name="gatoChecklist"
        sizes="104px"
      />
    </aside>
  );
}

/**
 * «Tutorías entre estudiantes» from the concept: the latest public tutoría avisos
 * (offers and requests) and the help card. Without tutorías the section is not shown.
 */
export function HomeTutoring() {
  const [items, setItems] = useState<Notice[] | null>(null);
  const locationReady = useUbicacionStore((store) => store.ready);
  const preferredFacultyId = useUbicacionStore((store) => store.ubicacion?.facultyId);

  useEffect(() => {
    if (!locationReady) return;
    let active = true;
    const request = new URLSearchParams({ tab: 'tutoring' });
    if (preferredFacultyId) request.set('preferredFacultyId', preferredFacultyId);
    listNotices(request)
      .then((page) => {
        if (active) setItems(page.items.slice(0, HOME_LIMIT));
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [locationReady, preferredFacultyId]);

  if (!items || items.length === 0) return null;

  return (
    <section aria-labelledby="home-tutoring" className="page-container relative mt-12 lg:mt-[50px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 right-12 hidden h-[248px] w-[478px] overflow-hidden xl:block"
      >
        <Illustration className="h-auto w-[478px] max-w-none" name="heroTutorias" sizes="478px" />
      </div>
      <HandNote className="absolute left-[646px] top-2.5 hidden w-[126px] -rotate-[4deg] xl:block">
        estudiar también es ayudarse ☺
      </HandNote>

      <div className="relative xl:w-[620px]">
        <SectionEyebrow className="mb-2.5">Tutorías entre estudiantes</SectionEyebrow>
        <h2
          className="font-sans text-[1.625rem] font-extrabold leading-tight tracking-[-0.035em] text-foreground sm:text-[3.25rem] sm:leading-[0.94] sm:tracking-[-0.05em]"
          id="home-tutoring"
        >
          Tutorías entre <br className="hidden sm:inline" />
          <span className="sm:text-link">estudiantes</span>
          <span aria-hidden="true" className="hidden text-orange sm:inline">
            .
          </span>
        </h2>
        <p className="mt-3.5 hidden max-w-[470px] font-sans text-base font-medium leading-snug text-secondary-foreground sm:block">
          Encontrá ayuda para entender un tema o publicá tu tutoría. El conocimiento también se
          comparte entre pares.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-5">
          <Link className={primaryAction} href={publishHref}>
            <PlusCircle aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Ofrezco tutorías
          </Link>
          <Link className={secondaryAction} href={findTutorHref}>
            <Search aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Busco tutor
          </Link>
        </div>
      </div>

      <div className="relative mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,296px)]">
        <ul
          className="-mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-2 sm:col-span-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:col-span-4 lg:grid-cols-4"
          role="list"
        >
          {items.map((notice) => (
            <li className="w-[72%] shrink-0 snap-start sm:w-auto" key={notice.id}>
              <TutoringCard notice={notice} />
            </li>
          ))}
        </ul>
        <div className="hidden sm:col-span-2 sm:block lg:col-span-1">
          <HelpCard />
        </div>
      </div>
    </section>
  );
}
