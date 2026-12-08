'use client';

import Link from 'next/link';
import {
  FileText,
  GraduationCap,
  ArrowRight,
  Eye,
  Share2,
  Pencil,
  Heart,
  MessageSquare,
} from 'lucide-react';
import { MaterialCard } from '@/components/subjects/subject-hub-parts';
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
  const [filter, setFilter] = useState<'materials' | 'experiences'>('materials');
  const [sort, setSort] = useState<'recent' | 'helpful'>('helpful');
  const [expanded, setExpanded] = useState(false);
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
  const filtered = filter === 'materials' ? materials : experiences;
  const ordered = [...filtered].sort(
    (a, b) =>
      (sort === 'helpful' ? (b.helpfulCount ?? 0) - (a.helpfulCount ?? 0) : 0) ||
      b.createdAt.localeCompare(a.createdAt) ||
      b.id.localeCompare(a.id),
  );
  const visible = expanded ? ordered : ordered.slice(0, 6);
  const materialCount = profile.contributionCounts?.materials ?? materials.length;
  const experienceCount = profile.contributionCounts?.experiences ?? experiences.length;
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
        {viewer?.username === username ? (
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-[1.5px] border-foreground bg-pastel-blue p-4 text-sm text-foreground"
            aria-label="Vista de tu perfil público"
          >
            <p className="flex min-w-0 items-center gap-3">
              <Eye aria-hidden="true" className="size-5 shrink-0" />
              <span>
                <b>Así ven tu perfil los demás.</b> Tus experiencias anónimas no aparecen acá.
              </span>
            </p>
          </div>
        ) : null}
        <section
          aria-label="Credencial DevsProject"
          className={cn(styles.credential, styles.surface)}
        >
          <div className={styles.credentialBanner} data-profile-cover>
            {customization.banner ? (
              // eslint-disable-next-line @next/next/no-img-element -- existing local banner art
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
          <div className={styles.credentialBody}>
            <div className={styles.credentialPortrait}>
              {/* eslint-disable-next-line @next/next/no-img-element -- existing avatar source */}
              <img
                alt={`Avatar de ${name}`}
                className={cn(
                  styles.avatar,
                  styles.credentialAvatar,
                  frameClass(customization.frame),
                  animated && styles.catAnimated,
                )}
                data-avatar
                height={120}
                src={avatarSrc(profile)}
                width={120}
              />
            </div>
            {profile.level ? (
              <p
                data-level-chip
                className={cn(
                  styles.credentialLevel,
                  'rounded-full border border-foreground bg-lime px-3 py-1 text-center text-sm font-extrabold text-foreground',
                )}
              >
                Nv. {profile.level.number} · <span>{profile.level.name}</span>
              </p>
            ) : null}
            <div className={styles.credentialIdentity}>
              <p
                className={cn(
                  'mb-2 text-sm font-extrabold tracking-[0.12em]',
                  styles.credentialEyebrow,
                )}
              >
                CREDENCIAL DEVSPROJECT
              </p>
              <h1 className="break-words text-3xl leading-none font-extrabold tracking-[-0.04em] sm:text-5xl">
                {name}
                <span aria-hidden="true" className="text-orange">
                  .
                </span>
              </h1>
              <p className={cn('mt-3 text-sm break-words', styles.muted)}>
                @{profile.username} · {memberSince(profile.memberSince)}
              </p>
              {profile.title ? (
                <p className="mt-2 text-sm font-bold" data-title>
                  {profile.title.name}
                </p>
              ) : null}
            </div>
            <div className={styles.credentialPersonal}>
              {profile.bio ? (
                <p className="max-w-prose text-base leading-relaxed">{profile.bio}</p>
              ) : null}
              {typeof profile.helpfulnessTotal === 'number' ? (
                <p className="mt-3 inline-flex items-center gap-2 text-sm font-bold">
                  <Heart aria-hidden="true" className="size-5 text-destructive-ink" />
                  <span>
                    {profile.helpfulnessTotal} {profile.helpfulnessTotal === 1 ? 'vez' : 'veces'}{' '}
                    «Me sirvió»
                  </span>
                </p>
              ) : null}
            </div>
            {viewer?.username === username ? (
              <div className={styles.credentialActions}>
                <Link className={spaceControl} href="/mi-espacio/configuracion">
                  <Pencil aria-hidden="true" className="size-4" />
                  Editar perfil
                </Link>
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
                  <Share2 aria-hidden="true" className="size-4" />
                  Compartir
                </button>
              </div>
            ) : null}

            {shareMessage ? (
              <p className="text-sm" role="status">
                {shareMessage}
              </p>
            ) : null}
          </div>
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid min-w-0 gap-8">
            {profile.pinned.length > 0 ? (
              <Section title="Aportes fijados" plain>
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {profile.pinned.map((entry) => (
                    <li
                      key={`${entry.type}:${entry.id}`}
                      className="row-span-5 grid grid-rows-subgrid"
                    >
                      <ContributionRow item={entry} onPreview={setPreview} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <Section title="Aportes" plain>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div aria-label="Tipo de aporte público" className="flex flex-wrap gap-2">
                  {(
                    [
                      ['materials', 'Materiales', FileText, materialCount],
                      ['experiences', 'Experiencias', MessageSquare, experienceCount],
                    ] as const
                  ).map(([id, label, Icon, count]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={filter === id}
                      onClick={() => {
                        setFilter(id);
                        setSort(id === 'materials' ? 'helpful' : 'recent');
                        setExpanded(false);
                      }}
                      className={cn(
                        spaceControl,
                        filter === id && 'bg-primary text-primary-foreground',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      {label} <span>{count}</span>
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Ordenar aportes cargados"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as 'recent' | 'helpful')}
                  className="min-h-11 rounded-full border-[1.5px] border-foreground bg-card px-3 text-sm font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  <option value="recent">Más recientes</option>
                  {filter === 'materials' ? <option value="helpful">Más útiles</option> : null}
                </select>
              </div>
              <p className={cn('text-sm', styles.muted)}>
                Orden entre los aportes cargados.{' '}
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
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visible.map((entry) => (
                    <li
                      key={`${entry.type}:${entry.id}`}
                      className="row-span-5 grid grid-rows-subgrid"
                    >
                      <ContributionRow item={entry} onPreview={setPreview} />
                    </li>
                  ))}
                </ul>
              )}
              {(contributions.hasMore &&
                (!profile.contributionCounts ||
                  (filter === 'materials' ? materialCount : experienceCount) > ordered.length)) ||
              visible.length < ordered.length ? (
                <div className="flex justify-center">
                  <button
                    className={spaceControl}
                    disabled={contributions.loading}
                    onClick={() => {
                      setExpanded(true);
                      if (contributions.hasMore) void loadMore();
                    }}
                    type="button"
                  >
                    {expanded || !profile.contributionCounts
                      ? 'Cargar más aportes'
                      : filter === 'materials'
                        ? `Ver los ${materialCount} materiales`
                        : `Ver las ${experienceCount} experiencias`}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </button>
                </div>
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
                <ul className="grid grid-cols-3 gap-4">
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
                <ul className="grid grid-cols-3 gap-4">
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

function Section({
  title,
  children,
  plain = false,
}: {
  title: string;
  children: React.ReactNode;
  plain?: boolean;
}) {
  const id = `perfil-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'grid min-w-0 gap-4',
        !plain && 'rounded-2xl border-[1.5px] border-foreground p-5',
        !plain && styles.surface,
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
      className={cn('flex min-w-0 flex-col items-center gap-2 text-center text-sm', styles.surface)}
    >
      <span className="grid size-16 shrink-0 place-items-center rounded-full border-[1.5px] border-foreground bg-secondary">
        {/* eslint-disable-next-line @next/next/no-img-element -- static gem svg from /public */}
        <img
          alt=""
          className="shrink-0"
          height={Math.min(size, 48)}
          src={gemPath(badge.slug, 'svg')}
          width={Math.min(size, 48)}
        />
      </span>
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
  if (item.type === 'MATERIAL')
    return (
      <MaterialCard
        material={{ ...item, resourceType: item.resourceType ?? 'OTRO' }}
        showSubject
        onPreview={() => onPreview(item)}
      />
    );
  const href = item.type === 'COURSE_REVIEW' ? `/resenas/${item.id}` : `/finales/${item.id}`;
  return (
    <Link
      className={cn(
        'row-span-5 grid h-full min-h-56 w-full grid-rows-subgrid gap-y-2 rounded-xl border-[1.5px] border-foreground p-4 text-left text-sm hover:border-link focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
        styles.surface,
      )}
      href={href}
    >
      <span
        data-contribution-chip
        className="flex min-h-8 items-start justify-between gap-3 self-start"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-foreground bg-pastel-blue px-2 py-1 text-sm font-bold text-foreground">
          <GraduationCap aria-hidden="true" className="size-4" />
          {TYPE_LABEL[item.type]}
        </span>
        <MessageSquare aria-hidden="true" className="size-4 text-muted-foreground" />
      </span>
      <span data-contribution-title className="block text-base font-extrabold leading-tight">
        {item.title}
      </span>
      <span data-contribution-meta className={cn('block text-sm', styles.muted)}>
        {item.subject.name}
      </span>
      <span />
      <span
        data-contribution-action
        className="flex min-h-11 items-center justify-end gap-2 self-end text-sm font-bold"
      >
        Ver <ArrowRight aria-hidden="true" className="size-4" />
      </span>
    </Link>
  );
}
