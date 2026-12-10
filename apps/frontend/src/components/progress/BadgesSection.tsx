'use client';

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { BadgeEarnedDialog } from '@/components/progress/BadgeEarnedDialog';
import { ErrorState, LoadingState } from '@/components/ui/shadcn';
import { spaceControl } from '@/components/profile/SpaceTabs';
import { cn } from '@/components/ui/shadcn/utils';
import { getApiError } from '@/lib/apiHelpers';
import { editionLabel, gemPath, MONTHS, TIER_LABEL } from '@/lib/badge-labels';
import {
  type BadgeRarity,
  type EarnedBadge,
  getMyBadges,
  markBadgesSeen,
  type MyBadges,
} from '@/lib/badges-client';

const RARITY: Record<BadgeRarity, string> = {
  COMUN: 'Común',
  RARA: 'Rara',
  TEMPORADA: 'De temporada',
  EDICION_UNICA: 'Edición única',
};

const TIER = TIER_LABEL;

/** «ago 2026», in the faculty's time zone (UTC-3). */
function monthYear(iso: string) {
  const local = new Date(new Date(iso).getTime() - 3 * 3_600_000);
  return `${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}`;
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Whether the viewer asked for reduced motion; assumed on the server. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(REDUCED_MOTION);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}

/**
 * Whether the element has been on screen (stays true once seen). Without
 * IntersectionObserver it counts as visible.
 */
function useInView(ref: React.RefObject<HTMLElement | null>, ready: boolean) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!ready || !element || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setInView(true));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setInView(true);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, ready, inView]);
  return inView;
}

/** The gem of an insignia: still, or playing its entrada once when newly earned. */
function Gem({
  animate,
  muted = false,
  size,
  slug,
}: {
  animate: boolean;
  muted?: boolean;
  size: number;
  slug: string;
}) {
  if (animate && slug !== 'anfitrion') {
    return (
      <div aria-hidden="true" style={{ height: size, width: size }}>
        <DotLottieReact
          autoplay
          loop={false}
          marker="entrada"
          src={gemPath(slug, 'lottie')}
          style={{ height: size, width: size }}
        />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static gem svg from /public
    <img
      alt=""
      className={cn('shrink-0', muted && 'opacity-40 grayscale')}
      height={size}
      src={gemPath(slug, 'svg')}
      width={size}
    />
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-sm font-extrabold text-foreground">
      {children}
    </span>
  );
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; badges: MyBadges };

/** The Insignias of «Tu progreso» (openspec reputation/badges). */
export function BadgesSection() {
  const [filter, setFilter] = useState<'all' | 'earned' | 'pending'>('all');
  const [state, setState] = useState<State>({ status: 'loading' });
  const [dismissedNew, setDismissedNew] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<EarnedBadge | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const markedSeen = useRef(new Set<string>());
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, state.status === 'ready');

  const unseen = useMemo(
    () =>
      state.status === 'ready' && inView && filter !== 'pending'
        ? state.badges.earned.filter((badge) => !badge.seen)
        : [],
    [state, inView, filter],
  );

  const dialogBadges = useMemo(
    () => (selectedBadge ? [selectedBadge] : !dismissedNew && unseen.length > 0 ? unseen : []),
    [selectedBadge, dismissedNew, unseen],
  );
  const dialogMode: 'new' | 'review' = selectedBadge ? 'review' : 'new';

  useEffect(() => {
    let active = true;
    getMyBadges()
      .then((badges) => {
        if (active) setState({ status: 'ready', badges });
      })
      .catch((error: unknown) => {
        if (active) setState({ status: 'error', message: getApiError(error) });
      });
    return () => {
      active = false;
    };
  }, []);

  // Mark each newly earned insignia seen only once its celebration is actually
  // shown, so badges later in a multi-badge queue stay unseen if the student
  // leaves before advancing to them.
  const handleBadgeShown = useCallback((badge: EarnedBadge) => {
    const key = `${badge.slug}:${badge.edition}`;
    if (markedSeen.current.has(key)) return;
    markedSeen.current.add(key);
    void markBadgesSeen([{ slug: badge.slug, edition: badge.edition }]).catch(() => undefined);
  }, []);

  if (state.status === 'loading') return <LoadingState heading="Cargando tus insignias" />;
  if (state.status === 'error') {
    return <ErrorState description={state.message} heading="No pudimos cargar tus insignias" />;
  }
  const { earned, pending, closest } = state.badges;
  const dialogShowingNew = dialogMode === 'new' && dialogBadges.length > 0;
  const animates = (badge: EarnedBadge) =>
    !badge.seen && !reducedMotion && inView && !dialogShowingNew;

  return (
    <section aria-labelledby="progress-badges" ref={sectionRef} className="min-w-0">
      <h2 className="text-lg font-extrabold tracking-[-0.02em]" id="progress-badges">
        Insignias
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Reconocen logros concretos. No dan puntos y lo anónimo no cuenta.
      </p>

      <div aria-label="Filtrar insignias" className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ['all', 'Todas'],
            ['earned', 'Ganadas'],
            ['pending', 'Por ganar'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            className={cn(spaceControl, filter === id && 'bg-primary text-primary-foreground')}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-2xl border-[1.5px] border-foreground bg-card p-5 xl:col-start-2 xl:row-start-1">
          {closest.length > 0 ? (
            <>
              <h3 className="mt-5 text-sm font-extrabold" id="badges-closest">
                Las más cercanas
              </h3>
              <ul
                aria-labelledby="badges-closest"
                className="mt-2 grid gap-5 sm:grid-cols-3 xl:grid-cols-1"
              >
                {closest.map((badge) => {
                  const percent = Math.round((badge.current / badge.target) * 100);
                  return (
                    <li className="flex items-center gap-3" key={badge.slug}>
                      <Gem animate={false} muted size={48} slug={badge.slug} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold">
                          {badge.name}
                          {badge.tier ? ` · ${TIER[badge.tier]}` : ''}
                        </p>
                        <div
                          aria-label={`${badge.name}: ${badge.current} de ${badge.target}`}
                          aria-valuemax={100}
                          aria-valuemin={0}
                          aria-valuenow={percent}
                          className="mt-1 h-2 overflow-hidden rounded-full border border-foreground bg-muted"
                          role="progressbar"
                        >
                          <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-muted-foreground">
                          {badge.missing}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          {filter !== 'pending' ? (
            <>
              <h3 className="mt-5 text-sm font-extrabold" id="badges-earned">
                Ganadas
              </h3>
              {earned.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Todavía no ganaste insignias. La primera llega con tu primer material publicado.
                </p>
              ) : (
                <ul
                  aria-label="Insignias ganadas"
                  className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
                >
                  {earned.map((badge) => (
                    <li key={`${badge.slug}-${badge.edition}`}>
                      <button
                        className="flex h-full w-full flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-foreground bg-card p-3 text-center transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        onClick={(event) => {
                          returnFocusRef.current = event.currentTarget;
                          setSelectedBadge(badge);
                        }}
                        type="button"
                      >
                        <Gem animate={animates(badge)} size={72} slug={badge.slug} />
                        <p className="text-sm font-extrabold leading-tight">{badge.name}</p>
                        <div className="flex flex-wrap justify-center gap-1">
                          <Chip>{RARITY[badge.rarity]}</Chip>
                          {badge.tier ? <Chip>{TIER[badge.tier]}</Chip> : null}
                          {editionLabel(badge.edition) ? (
                            <Chip>{editionLabel(badge.edition)}</Chip>
                          ) : null}
                        </div>
                        <p className="text-sm font-bold text-success-ink">
                          Ganada · {monthYear(badge.earnedAt)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
          {filter !== 'earned' && pending.length > 0 ? (
            <>
              <h3 className="mt-5 text-sm font-extrabold" id="badges-pending">
                Por ganar
              </h3>
              <ul
                aria-label="Insignias por ganar"
                className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
              >
                {pending.map((badge) => (
                  <li
                    className="flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-line bg-card p-3 text-center"
                    key={badge.slug}
                  >
                    <Gem animate={false} muted size={56} slug={badge.slug} />
                    <p className="text-sm font-bold leading-tight text-muted-foreground">
                      {badge.name}
                    </p>
                    <Chip>{RARITY[badge.rarity]}</Chip>
                    <p className="text-sm leading-snug text-muted-foreground">
                      {badge.description}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>

      <BadgeEarnedDialog
        badges={dialogBadges}
        mode={dialogMode}
        onBadgeShown={handleBadgeShown}
        onClose={() => {
          if (selectedBadge) {
            const trigger = returnFocusRef.current;
            returnFocusRef.current = null;
            setSelectedBadge(null);
            queueMicrotask(() => {
              if (trigger?.isConnected) trigger.focus();
            });
            return;
          }
          setDismissedNew(true);
        }}
        reducedMotion={reducedMotion}
      />
    </section>
  );
}
