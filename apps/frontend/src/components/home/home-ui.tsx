import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';

/** Shared focus ring for links on cream or white surfaces. */
export const focusRing =
  'outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The concept's navy-outlined card action («Ver recurso», «Ver publicación»). */
export const cardActionClassName = cn(
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-foreground bg-card px-3.5 font-sans text-[0.8125rem] font-bold text-foreground transition-colors hover:bg-secondary',
  focusRing,
);

/** The square-bullet uppercase label above section titles («Eventos», «Compra / venta»). */
export function SectionEyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-[0.17em] text-link',
        className,
      )}
    >
      <span aria-hidden="true" className="block size-2 bg-link" />
      {children}
    </p>
  );
}

/** «Ver todos →», the section's way to its full listing. */
export function MoreLink({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <Link
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm font-sans text-sm font-bold text-link hover:underline',
        focusRing,
      )}
      href={href}
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.2} />
    </Link>
  );
}

/**
 * The concept's section heading: optional eyebrow, a 31px title, a muted subtitle
 * and the «Ver todos» link aligned to the bottom right.
 */
export function SectionHeader({
  eyebrow,
  id,
  more,
  subtitle,
  title,
}: {
  eyebrow?: string;
  id: string;
  more?: { href: string; label: string };
  subtitle?: string;
  title: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <SectionEyebrow className="mb-2.5">{eyebrow}</SectionEyebrow> : null}
        <h2
          className="font-sans text-[1.625rem] font-extrabold leading-tight tracking-[-0.035em] text-balance text-foreground sm:text-[1.9375rem]"
          id={id}
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1.5 hidden font-sans text-[0.96875rem] font-medium text-muted-foreground sm:block">
            {subtitle}
          </p>
        ) : null}
      </div>
      {more ? <MoreLink href={more.href}>{more.label}</MoreLink> : null}
    </div>
  );
}

/**
 * The concept's illustrations (owner's UI concept), served as lossless WebP with
 * their intrinsic size reserved. See assets/ilustraciones/PROVENANCE.md.
 */
export const illustrations = {
  heroMochila: { src: '/assets/ilustraciones/hero-mochila.webp', width: 960, height: 720 },
  gatoBocadillo: { src: '/assets/ilustraciones/gato-bocadillo.webp', width: 440, height: 352 },
  heroCampus: { src: '/assets/ilustraciones/hero-campus.webp', width: 820, height: 404 },
  heroClasificados: {
    src: '/assets/ilustraciones/hero-clasificados.webp',
    width: 1000,
    height: 470,
  },
  gatoCargando: { src: '/assets/ilustraciones/gato-cargando.webp', width: 420, height: 408 },
  heroTutorias: { src: '/assets/ilustraciones/hero-tutorias.webp', width: 760, height: 354 },
  gatoChecklist: { src: '/assets/ilustraciones/gato-checklist.webp', width: 330, height: 311 },
  gatoTrofeo: { src: '/assets/ilustraciones/gato-trofeo.webp', width: 240, height: 216 },
  gatoBirreteLaptop: {
    src: '/assets/ilustraciones/gato-birrete-laptop.webp',
    width: 360,
    height: 275,
  },
  gatoIdea: { src: '/assets/ilustraciones/gato-idea.webp', width: 300, height: 298 },
  heroTutoria: { src: '/assets/ilustraciones/hero-tutoria.webp', width: 760, height: 385 },
  heroUniversidades: {
    src: '/assets/ilustraciones/hero-universidades.webp',
    width: 840,
    height: 439,
  },
  heroIngenieria: { src: '/assets/ilustraciones/hero-ingenieria.webp', width: 820, height: 410 },
  gatoMapa: { src: '/assets/ilustraciones/gato-mapa.webp', width: 453, height: 460 },
  gatoMochilaVacia: {
    src: '/assets/ilustraciones/gato-mochila-vacia.webp',
    width: 460,
    height: 457,
  },
  gatoDesenchufado: {
    src: '/assets/ilustraciones/gato-desenchufado.webp',
    width: 449,
    height: 460,
  },
  gatoEtiqueta: { src: '/assets/ilustraciones/gato-etiqueta.webp', width: 460, height: 454 },
  gatoEscribe: { src: '/assets/ilustraciones/gato-escribe.webp', width: 300, height: 295 },
} as const;

export function Illustration({
  alt = '',
  className,
  name,
  preload = false,
  sizes,
}: {
  alt?: string;
  className?: string;
  name: keyof typeof illustrations;
  preload?: boolean;
  sizes: string;
}) {
  const art = illustrations[name];
  return (
    <Image
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className}
      height={art.height}
      preload={preload}
      sizes={sizes}
      src={art.src}
      width={art.width}
    />
  );
}

/** A Caveat note from the concept. Decoration only: hidden from assistive technology. */
export function HandNote({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none block select-none text-center font-hand text-xl font-bold leading-[1.08] text-foreground',
        className,
      )}
    >
      {children}
    </span>
  );
}
