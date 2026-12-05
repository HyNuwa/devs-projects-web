'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, ChevronRight, FileText, Heart } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';
import { getMaterialDiscovery } from '@/lib/discovery-client';
import { resourceTypeLabel } from '@/lib/presentation-labels';
import type { Material, MaterialResourceType } from '@/types/material';

import { Illustration, SectionHeader, cardActionClassName, focusRing } from './home-ui';

const RECENT_LIMIT = 4;

/** Pastel tint and solid square of each resource type, from the concept's type pills. */
const typeTint: Record<MaterialResourceType, { tint: string; square: string }> = {
  PARCIAL: { tint: 'bg-pastel-pink', square: 'bg-[#FD4F8D]' },
  FINAL: { tint: 'bg-pastel-lime', square: 'bg-[#8DB600]' },
  APUNTE: { tint: 'bg-pastel-blue', square: 'bg-primary' },
  RESUMEN: { tint: 'bg-pastel-orange', square: 'bg-orange' },
  TRABAJO_PRACTICO: { tint: 'bg-pastel-mint', square: 'bg-success' },
  GUIA_EJERCICIOS: { tint: 'bg-pastel-green', square: 'bg-success' },
  OTRO: { tint: 'bg-muted', square: 'bg-muted-foreground' },
};

type RecentState =
  { status: 'loading' } | { status: 'ready'; materials: Material[] } | { status: 'error' };

/** Opens the resource preview dialog of `/buscar` for this material. */
export function materialPreviewHref(material: Material) {
  const params = new URLSearchParams({
    q: material.title,
    subjectId: material.subject.id,
    archivo: material.id,
  });
  return `/buscar?${params.toString()}`;
}

function fileKind(material: Material) {
  const subtype = material.fileType.split('/').pop()?.toUpperCase();
  return subtype && subtype.length <= 5 ? subtype : null;
}

function materialMeta(material: Material) {
  return [
    material.academicYear ? String(material.academicYear) : null,
    material.professor ? `Prof. ${material.professor.name}` : null,
    fileKind(material),
  ].filter((part): part is string => Boolean(part));
}

function TypePill({ type }: { type: MaterialResourceType }) {
  const tone = typeTint[type] ?? typeTint.OTRO;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 font-sans text-[0.78125rem] font-bold text-foreground',
        tone.tint,
      )}
    >
      <span aria-hidden="true" className={cn('block size-3 rounded-[4px]', tone.square)} />
      {resourceTypeLabel(type)}
    </span>
  );
}

function HelpfulCount({ count }: { count: number }) {
  return (
    <span
      aria-label={count === 1 ? 'Le sirvió a 1 persona' : `Le sirvió a ${count} personas`}
      className="inline-flex items-center gap-1.5 font-sans text-[0.84375rem] font-bold text-foreground"
      role="img"
    >
      <Heart aria-hidden="true" className="size-4 text-[#E01F63]" strokeWidth={2.2} />
      {count}
    </span>
  );
}

/** Desktop card: type pill, title, materia, meta, helpful count and «Ver recurso». */
function ResourceCard({ material }: { material: Material }) {
  const meta = materialMeta(material);
  return (
    <article className="flex flex-col gap-3 rounded-[15px] border-[1.5px] border-line bg-card px-4 pb-4 pt-4">
      <div className="flex items-start justify-between gap-2">
        <TypePill type={material.resourceType} />
        <FileText aria-hidden="true" className="size-4 text-muted-foreground" strokeWidth={1.8} />
      </div>
      <div>
        <h3 className="font-sans text-[1.0625rem] font-extrabold leading-tight tracking-[-0.02em] text-foreground">
          {material.title}
        </h3>
        <p className="mt-1 font-sans text-sm font-bold text-link">{material.subject.name}</p>
      </div>
      {meta.length > 0 ? (
        <p className="flex flex-wrap items-center gap-1.5 font-sans text-xs font-semibold text-muted-foreground">
          <CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={2} />
          {meta.join(' · ')}
        </p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <HelpfulCount count={material.helpfulCount} />
        <Link
          aria-label={`Ver recurso: ${material.title}`}
          className={cardActionClassName}
          href={materialPreviewHref(material)}
        >
          Ver recurso
          <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
        </Link>
      </div>
    </article>
  );
}

/** Phone row from MovilInicio: tinted icon, title, materia and meta, with a chevron. */
function ResourceRow({ material }: { material: Material }) {
  const tone = typeTint[material.resourceType] ?? typeTint.OTRO;
  const meta = materialMeta(material);
  return (
    <Link
      className={cn(
        'flex items-center gap-3.5 rounded-2xl border-[1.5px] border-foreground bg-card p-3.5',
        focusRing,
      )}
      href={materialPreviewHref(material)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-12 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-foreground',
          tone.tint,
        )}
      >
        <FileText className="size-5 text-foreground" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-sans text-base font-extrabold tracking-[-0.02em] text-foreground">
          {material.title}
        </span>
        <span className="block truncate font-sans text-sm font-medium text-muted-foreground">
          {resourceTypeLabel(material.resourceType)} · {material.subject.name}
        </span>
        {meta.length > 0 ? (
          <span className="mt-0.5 block truncate font-sans text-xs font-semibold text-muted-foreground">
            {meta.join(' · ')}
          </span>
        ) : null}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-5 shrink-0 text-foreground"
        strokeWidth={2}
      />
    </Link>
  );
}

/** The pink «Experiencias que inspiran» card that closes the row on wide screens. */
function CommunityCard() {
  return (
    <aside
      aria-labelledby="home-community-card"
      className="relative hidden min-h-[230px] flex-col overflow-hidden rounded-[18px] bg-pastel-pink p-5 lg:flex"
    >
      <p className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-destructive-ink">
        Comunidad
      </p>
      <h2
        className="mt-2 max-w-[190px] font-sans text-[1.4375rem] font-extrabold leading-[1.12] tracking-[-0.032em] text-foreground"
        id="home-community-card"
      >
        Experiencias que inspiran.
      </h2>
      <p className="mt-2 max-w-[180px] font-sans text-[0.8125rem] font-medium leading-snug text-foreground">
        Leé consejos, estrategias y experiencias reales de otros estudiantes.
      </p>
      <Link
        className={cn(
          'relative z-10 mt-auto inline-flex min-h-11 items-center gap-2 self-start rounded-[10px] bg-foreground px-4 font-sans text-[0.8125rem] font-bold text-background hover:bg-foreground/90',
          focusRing,
        )}
        href="/experiencias"
      >
        Ver experiencias
        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
      </Link>
      <Illustration
        className="pointer-events-none absolute -bottom-2 -right-2.5 h-auto w-[180px] xl:w-[196px]"
        name="gatoBocadillo"
        sizes="196px"
      />
    </aside>
  );
}

function EmptyResources() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[15px] border-[1.5px] border-dashed border-border bg-card p-5 lg:col-span-1">
      <BookOpen aria-hidden="true" className="size-6 text-link" strokeWidth={1.8} />
      <p className="font-sans text-sm leading-relaxed text-secondary-foreground">
        Todavía no hay recursos públicos para mostrar. ¿Tenés uno que pueda ayudar?
      </p>
      <Link className={cardActionClassName} href="/materiales/nuevo">
        Subir material
        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
      </Link>
    </div>
  );
}

/**
 * «Recursos recientes» from the concept: the last public resources as cards (rows on
 * phones) next to the community card. Only real public materials are shown.
 */
export function RecentResources() {
  const [state, setState] = useState<RecentState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMaterialDiscovery({ limit: RECENT_LIMIT, sort: 'RECENT' })
      .then((page) => {
        if (active) setState({ status: 'ready', materials: page.data });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section aria-labelledby="home-recent-resources" className="page-container mt-10 lg:mt-[38px]">
      <div className="grid gap-x-7 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <SectionHeader
          id="home-recent-resources"
          more={{ href: '/buscar', label: 'Ver todos' }}
          subtitle="Lo último que compartió la comunidad."
          title="Recursos recientes"
        />
        <div aria-hidden="true" className="hidden lg:block" />

        <div className="min-w-0">
          {state.status === 'loading' ? (
            <p aria-live="polite" className="font-sans text-sm text-secondary-foreground">
              Cargando recursos recientes…
            </p>
          ) : null}
          {state.status === 'error' ? (
            <div className="flex flex-wrap items-center gap-3 rounded-[15px] border-[1.5px] border-dashed border-border bg-card p-5">
              <p className="font-sans text-sm text-secondary-foreground">
                No pudimos cargar los recursos recientes.
              </p>
              <button
                className={cardActionClassName}
                onClick={() => {
                  setState({ status: 'loading' });
                  setAttempt((value) => value + 1);
                }}
                type="button"
              >
                Reintentar
              </button>
            </div>
          ) : null}
          {state.status === 'ready' && state.materials.length === 0 ? <EmptyResources /> : null}
          {state.status === 'ready' && state.materials.length > 0 ? (
            <>
              <ul className="hidden gap-[15px] sm:grid sm:grid-cols-2 xl:grid-cols-4" role="list">
                {state.materials.map((material) => (
                  <li className="flex" key={material.id}>
                    <ResourceCard material={material} />
                  </li>
                ))}
              </ul>
              <ul className="grid gap-3 sm:hidden" role="list">
                {state.materials.slice(0, 3).map((material) => (
                  <li key={material.id}>
                    <ResourceRow material={material} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <CommunityCard />
      </div>
    </section>
  );
}
