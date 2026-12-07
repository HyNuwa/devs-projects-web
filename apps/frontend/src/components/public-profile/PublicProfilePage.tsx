'use client';

import Link from 'next/link';
import { FileText, GraduationCap, ArrowUpRight } from 'lucide-react';
import { spaceControl } from '@/components/profile/SpaceTabs';
import { useAuthStore } from '@/stores/authStore';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { MaterialPreviewDialog } from '@/components/discovery/MaterialPreviewDialog';
import { avatarSrc, isAnimatedCat } from '@/components/layout/account';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { getApiError } from '@/lib/apiHelpers';
import { editionLabel, gemPath, TIER_LABEL } from '@/lib/badge-labels';
import {
  getProfileContributions,
  getPublicProfile,
  type ContributionItem,
  type PublicBadge,
  type PublicProfile,
} from '@/lib/profile-client';

import {
  ACCENT_COLORS,
  backgroundClass,
  bannerSrc,
  frameClass,
  profileStyles as styles,
  themeClass,
} from './cosmetics';

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const TYPE_LABEL: Record<ContributionItem['type'], string> = {
  MATERIAL: 'Material',
  COURSE_REVIEW: 'Reseña de cursada',
  EXAM_EXPERIENCE: 'Experiencia de final',
};

type State =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profile: PublicProfile };

type Contributions = {
  items: ContributionItem[];
  page: number;
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Whether the viewer asked for reduced motion; assumed on the server. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED_MOTION);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}

/** «Miembro desde marzo de 2026», from `YYYY-MM`. */
function memberSince(month: string) {
  const [year, number] = month.split('-').map(Number);
  return `Miembro desde ${MONTH_NAMES[number - 1]} de ${year}`;
}

const isNotFound = (error: unknown) =>
  (error as { response?: { status?: number } })?.response?.status === 404;

/**
 * The perfil público (openspec reputation/public-profile): personalization,
 * nivel, insignias, aportes fijados and signed contributions. Open to anyone.
 */
export function PublicProfilePage({ username }: { username: string }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [contributions, setContributions] = useState<Contributions>({
    items: [],
    page: 0,
    hasMore: false,
    loading: true,
    failed: false,
  });
  const viewer = useAuthStore((store) => store.user);
  const [filter, setFilter] = useState<'all' | 'materials' | 'experiences'>('all');
  const [shareMessage, setShareMessage] = useState('');
  const [preview, setPreview] = useState<ContributionItem | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    let active = true;
    getPublicProfile(username)
      .then((profile) => {
        if (active) setState({ status: 'ready', profile });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isNotFound(error)
            ? { status: 'not-found' }
            : { status: 'error', message: getApiError(error) },
        );
      });
    getProfileContributions(username, 1)
      .then((page) => {
        if (active) setContributions({ ...page, loading: false, failed: false });
      })
      .catch(() => {
        if (active) setContributions((current) => ({ ...current, loading: false, failed: true }));
      });
    return () => {
      active = false;
    };
  }, [username]);

  async function loadMore() {
    setContributions((current) => ({ ...current, loading: true }));
    try {
      const next = await getProfileContributions(username, contributions.page + 1);
      setContributions((current) => ({
        items: [...current.items, ...next.items],
        page: next.page,
        hasMore: next.hasMore,
        loading: false,
        failed: false,
      }));
    } catch {
      setContributions((current) => ({ ...current, loading: false, failed: true }));
    }
  }

  if (state.status === 'loading') return <LoadingState heading="Cargando el perfil" />;
  if (state.status === 'not-found') {
    return (
      <EmptyState
        illustration="submissions"
        description="Puede que el nombre de usuario esté mal escrito."
        heading="No encontramos ese perfil"
      />
    );
  }
  if (state.status === 'error') {
    return <ErrorState description={state.message} heading="No pudimos cargar el perfil" />;
  }

  const { profile } = state;
  const materials = contributions.items.filter((item) => item.type === 'MATERIAL');
  const experiences = contributions.items.filter((item) => item.type !== 'MATERIAL');
  const visible =
    filter === 'materials'
      ? materials
      : filter === 'experiences'
        ? experiences
        : contributions.items;
  const subjects = new Map<string, { name: string; code: string | null; count: number }>();
  for (const item of contributions.items) {
    const key = item.subject.code ?? item.subject.name;
    const previous = subjects.get(key);
    subjects.set(key, { ...item.subject, count: (previous?.count ?? 0) + 1 });
  }
  const topSubjects = [...subjects.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  const { customization } = profile;
  const name = profile.displayName || profile.username;
  const animated = isAnimatedCat(profile.avatarCat) && !reducedMotion;
  const accent = customization.accent ? ACCENT_COLORS[customization.accent] : undefined;

  return (
    <div
      className={cn(
        styles.page,
        backgroundClass(customization.background),
        themeClass(customization.theme),
        'min-h-screen font-sans',
      )}
      data-profile-root
      style={accent ? ({ '--profile-accent': accent } as React.CSSProperties) : undefined}
    >
      {preview ? (
        <MaterialPreviewDialog
          file={{
            id: preview.id,
            title: preview.title,
            createdAt: preview.createdAt,
            fileType: preview.fileType ?? '',
            academicYear: preview.academicYear,
          }}
          focusTargetId={`aporte-${preview.type}-${preview.id}`}
          onRequestClose={() => setPreview(null)}
          open
          subjectName={preview.subject.name}
        />
      ) : null}

      <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 pb-16 pt-6 sm:px-8 xl:px-16">
        <header className="overflow-hidden rounded-2xl border-[1.5px] border-foreground shadow-pop">
          <div
            className={cn(
              'relative bg-secondary',
              customization.banner ? 'h-24 sm:h-40' : 'h-16',
              styles.accentRule,
            )}
          >
            {customization.banner ? (
              // eslint-disable-next-line @next/next/no-img-element -- local banner art
              <img
                alt=""
                className="size-full object-cover"
                data-banner
                height={500}
                src={bannerSrc(customization.banner)}
                width={1500}
              />
            ) : null}
          </div>
          <div
            className={cn('flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end', styles.surface)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- avatar from an arbitrary host or /avatars */}
            <img
              alt={`Avatar de ${name}`}
              className={cn(
                'relative z-10 -mt-14 size-28 border-[1.5px] border-foreground bg-card object-cover',
                styles.avatar,
                frameClass(customization.frame),
                animated && styles.catAnimated,
              )}
              data-avatar
              height={112}
              src={avatarSrc(profile)}
              width={112}
            />
            <div className="min-w-0 flex-1 sm:pb-1">
              <h1 className="break-words text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">
                {name}
                <span aria-hidden="true" className="text-orange">
                  .
                </span>
              </h1>
              <p className={cn('text-sm break-words text-muted-foreground', styles.muted)}>
                @{profile.username}
              </p>
              {profile.title ? (
                <p className={cn('mt-1 text-sm font-bold', styles.accentText)} data-title>
                  {profile.title.name}
                </p>
              ) : null}
            </div>
            <div className="grid gap-1 text-sm sm:text-right">
              {profile.level ? (
                <p className="font-extrabold">
                  Nv. {profile.level.number} · {profile.level.name}
                </p>
              ) : null}
              <p className={cn('text-muted-foreground', styles.muted)}>
                {memberSince(profile.memberSince)}
              </p>
            </div>
          </div>
          {profile.bio ? (
            <p className={cn('border-t-[1.5px] border-border px-5 py-4 text-sm', styles.surface)}>
              {profile.bio}
            </p>
          ) : null}
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className={styles.muted}>
            Perfil público · Las experiencias anónimas no aparecen ni se cuentan.
          </p>
          <div className="flex flex-wrap gap-3">
            {viewer?.username === username ? (
              <Link className={spaceControl} href="/mi-espacio/configuracion">
                Editar perfil
              </Link>
            ) : null}
            <button
              className={spaceControl}
              type="button"
              onClick={() => {
                void navigator.clipboard
                  .writeText(window.location.href)
                  .then(() => setShareMessage('Enlace copiado.'))
                  .catch(() =>
                    setShareMessage(
                      'No pudimos copiar el enlace. Podés copiar la dirección del navegador.',
                    ),
                  );
              }}
            >
              Compartir perfil
            </button>
          </div>
          {shareMessage ? <p role="status">{shareMessage}</p> : null}
        </div>
        {!contributions.failed && !contributions.loading ? (
          <dl
            aria-label="Resumen de aportes cargados"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {(
              [
                ['Aportes cargados', contributions.items.length],
                ['Materiales cargados', materials.length],
                ['Experiencias cargadas', experiences.length],
                ['Materias en estos aportes', subjects.size],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className={cn(
                  'rounded-xl border-[1.5px] border-foreground p-4 text-center',
                  styles.surface,
                )}
              >
                <dd className="text-3xl font-extrabold">{value}</dd>
                <dt className={cn('mt-1 text-sm font-semibold', styles.muted)}>{label}</dt>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid min-w-0 gap-8">
            {profile.pinned.length > 0 ? (
              <Section title="Aportes fijados">
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {profile.pinned.map((entry) => (
                    <li key={`${entry.type}:${entry.id}`}>
                      <ContributionRow item={entry} onPreview={setPreview} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <Section title="Aportes">
              <div aria-label="Tipo de aporte público" className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', 'Todos'],
                    ['materials', 'Materiales'],
                    ['experiences', 'Experiencias'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={filter === id}
                    onClick={() => setFilter(id)}
                    className={cn(
                      spaceControl,
                      filter === id && 'bg-primary text-primary-foreground',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className={cn('text-sm', styles.muted)}>
                Entre los aportes cargados.{' '}
                {contributions.failed
                  ? 'No se pudieron cargar todos los aportes.'
                  : contributions.hasMore
                    ? 'Hay más aportes por cargar.'
                    : contributions.loading
                      ? 'Cargando aportes…'
                      : 'Ya se cargaron todos los aportes públicos.'}
              </p>

              {contributions.failed ? (
                <p className="text-sm font-semibold text-destructive-ink" role="alert">
                  No pudimos cargar sus aportes.
                </p>
              ) : null}
              {contributions.items.length === 0 &&
              !contributions.loading &&
              !contributions.failed ? (
                <p className={cn('text-sm break-words text-muted-foreground', styles.muted)}>
                  Todavía no hay aportes publicados con su nombre.
                </p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2">
                  {visible.map((entry) => (
                    <li key={`${entry.type}:${entry.id}`}>
                      <ContributionRow item={entry} onPreview={setPreview} />
                    </li>
                  ))}
                </ul>
              )}
              {contributions.hasMore ? (
                <button
                  className="mt-4 min-h-11 rounded-lg border-[1.5px] border-foreground px-4 text-sm font-bold disabled:opacity-60"
                  disabled={contributions.loading}
                  onClick={loadMore}
                  type="button"
                >
                  Ver más aportes
                </button>
              ) : null}
              {visible.length === 0 && contributions.items.length > 0 ? (
                <p className={cn('text-sm', styles.muted)}>
                  No hay aportes de este tipo entre los cargados.
                </p>
              ) : null}
            </Section>
          </div>
          <aside className="grid min-w-0 gap-6">
            {profile.featured.length > 0 ? (
              <Section title="Insignias destacadas">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {profile.featured.map((badge) => (
                    <li key={badge.slug}>
                      <BadgeCard badge={badge} size={72} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            {profile.badges.length > 0 ? (
              <Section title="Insignias">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {profile.badges.map((badge) => (
                    <li key={`${badge.slug}:${badge.edition}`}>
                      <BadgeCard badge={badge} size={48} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <Section title="Donde más aporta">
              <p className={cn('text-sm', styles.muted)}>
                Entre los aportes cargados, por materia.
              </p>
              {topSubjects.length ? (
                <ul className="divide-y divide-line">
                  {topSubjects.map((subject) => (
                    <li
                      key={subject.code ?? subject.name}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <span className="min-w-0 text-sm font-bold">{subject.name}</span>
                      <span className={cn('shrink-0 text-sm', styles.muted)}>
                        {subject.count} aportes
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={cn('text-sm', styles.muted)}>Todavía no hay materias para mostrar.</p>
              )}
            </Section>
            <div
              className={cn(
                'flex items-center gap-4 rounded-2xl border-[1.5px] border-dashed border-foreground p-5',
                styles.surface,
              )}
            >
              <p className="text-sm">
                Compartir también es hacer facultad. Cada aporte ayuda a alguien más.
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element -- owner-authorized local artwork */}
              <img
                alt=""
                src="/assets/ilustraciones/gato-trofeo.webp"
                width={240}
                height={216}
                className="h-auto w-24 shrink-0"
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `perfil-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'grid min-w-0 gap-3 rounded-2xl border-[1.5px] border-foreground p-5',
        styles.surface,
      )}
    >
      <h2 className="text-xl font-extrabold tracking-[-0.03em]" id={id}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function BadgeCard({ badge, size }: { badge: PublicBadge; size: number }) {
  const edition = editionLabel(badge.edition);
  return (
    <div
      className={cn(
        'flex h-full min-w-0 flex-col items-center gap-3 rounded-xl border-[1.5px] border-border p-3 text-center text-sm',
        styles.surface,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static gem svg from /public */}
      <img
        alt=""
        className="shrink-0"
        height={size}
        src={gemPath(badge.slug, 'svg')}
        width={size}
      />
      <div className="min-w-0">
        <p className="font-extrabold">{badge.name}</p>
        <p className={cn('text-muted-foreground', styles.muted)}>
          {[badge.tier ? TIER_LABEL[badge.tier] : null, edition].filter(Boolean).join(' · ')}
        </p>
      </div>
    </div>
  );
}

function ContributionRow({
  item,
  onPreview,
}: {
  item: ContributionItem;
  onPreview: (item: ContributionItem) => void;
}) {
  const Icon = item.type === 'MATERIAL' ? FileText : GraduationCap;
  const body = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="rounded-md bg-secondary px-2 py-1 text-sm font-bold text-foreground">
          {TYPE_LABEL[item.type]}
        </span>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="mt-4 block text-lg font-extrabold leading-tight">{item.title}</span>
      <span className={cn('mt-2 block text-sm', styles.muted)}>{item.subject.name}</span>
      {item.type === 'MATERIAL' && item.academicYear ? (
        <span className={cn('mt-1 block text-sm', styles.muted)}>Ciclo {item.academicYear}</span>
      ) : null}
      <span className="mt-5 flex items-center gap-2 text-sm font-bold">
        Ver aporte <ArrowUpRight aria-hidden="true" className="size-4" />
      </span>
    </>
  );
  const className = cn(
    'block h-full min-h-48 w-full rounded-xl border-[1.5px] border-foreground p-5 text-left text-sm hover:border-link focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
    styles.surface,
  );
  if (item.type === 'MATERIAL') {
    return (
      <button
        className={className}
        id={`aporte-${item.type}-${item.id}`}
        onClick={() => onPreview(item)}
        type="button"
      >
        {body}
      </button>
    );
  }
  const href = item.type === 'COURSE_REVIEW' ? `/resenas/${item.id}` : `/finales/${item.id}`;
  return (
    <Link className={className} href={href}>
      {body}
    </Link>
  );
}
