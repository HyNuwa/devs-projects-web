'use client';

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Star, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import { getApiError } from '@/lib/apiHelpers';
import { editionLabel, gemPath, MONTHS, TIER_LABEL } from '@/lib/badge-labels';
import type { BadgeRarity, BadgeTier, EarnedBadge } from '@/lib/badges-client';
import {
  getMyProfileCustomization,
  type MyProfileCustomization,
  type ProfileOption,
  saveMyProfileCustomization,
} from '@/lib/profile-client';

const RARITY_LABEL: Record<BadgeRarity, string> = {
  COMUN: 'Común',
  RARA: 'Rara',
  TEMPORADA: 'De temporada',
  EDICION_UNICA: 'Edición única',
};

const RARITY_TONE: Record<BadgeRarity, string> = {
  COMUN: 'bg-muted text-foreground',
  RARA: 'bg-pastel-blue text-link',
  TEMPORADA: 'bg-pastel-orange text-orange-ink',
  EDICION_UNICA: 'bg-pastel-mint text-success-ink',
};

const TIER_TONE: Record<BadgeTier, string> = {
  BRONCE: 'bg-pastel-orange text-orange-ink',
  PLATA: 'bg-secondary text-foreground',
  ORO: 'bg-pastel-lime text-success-ink',
};

/** «Ojo atento» is about moderation reports and never appears on the public profile. */
const PRIVATE_BADGE_SLUGS = new Set(['ojo-atento']);

const CONFETTI = [
  'left-[14%] top-[18%] h-3.5 w-1.5 rotate-[20deg] bg-destructive',
  'right-[18%] top-[13%] h-3.5 w-1.5 -rotate-[30deg] bg-lime',
  'right-[11%] top-[38%] size-2 bg-orange',
  'left-[10%] top-[44%] h-3.5 w-1.5 rotate-[60deg] bg-primary',
  'right-[8%] top-[24%] h-3 w-1.5 rotate-[10deg] bg-gold',
  'left-[8%] top-[30%] size-2 bg-lime',
  'right-[24%] top-[48%] h-3.5 w-1.5 -rotate-[50deg] bg-destructive',
  'left-[28%] top-[9%] h-3 w-1.5 rotate-[35deg] bg-orange',
];

function monthYear(iso: string) {
  const local = new Date(new Date(iso).getTime() - 3 * 3_600_000);
  return `${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}`;
}

function unlockText(option: ProfileOption) {
  return option.kind === 'frame'
    ? `Desbloqueaste ${option.label} para tu avatar`
    : `Desbloqueaste ${option.label} para tu perfil público`;
}

type CustomizationState =
  { status: 'loading' } | { status: 'ready'; data: MyProfileCustomization } | { status: 'error' };

export function BadgeEarnedDialog({
  badges,
  mode,
  reducedMotion,
  onClose,
  onBadgeShown,
}: {
  badges: EarnedBadge[];
  mode: 'new' | 'review';
  reducedMotion: boolean;
  onClose: () => void;
  onBadgeShown?: (badge: EarnedBadge) => void;
}) {
  if (badges.length === 0) return null;
  const dialogKey = badges.map((badge) => `${badge.slug}:${badge.edition}`).join(',');
  return (
    <BadgeEarnedDialogContent
      badges={badges}
      key={dialogKey}
      mode={mode}
      onBadgeShown={onBadgeShown}
      onClose={onClose}
      reducedMotion={reducedMotion}
    />
  );
}

function BadgeEarnedDialogContent({
  badges,
  mode,
  reducedMotion,
  onClose,
  onBadgeShown,
}: {
  badges: EarnedBadge[];
  mode: 'new' | 'review';
  reducedMotion: boolean;
  onClose: () => void;
  onBadgeShown?: (badge: EarnedBadge) => void;
}) {
  const [index, setIndex] = useState(0);
  const [customization, setCustomization] = useState<CustomizationState>({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justFeaturedSlug, setJustFeaturedSlug] = useState<string | null>(null);

  const badge = badges[index] ?? badges[0];
  const hasMore = index < badges.length - 1;

  useEffect(() => {
    if (mode === 'new' && badge) {
      onBadgeShown?.(badge);
    }
  }, [mode, badge, onBadgeShown]);

  useEffect(() => {
    let active = true;
    getMyProfileCustomization()
      .then((data) => {
        if (active) setCustomization({ status: 'ready', data });
      })
      .catch(() => {
        if (active) setCustomization({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, []);

  const isKnownPrivate = PRIVATE_BADGE_SLUGS.has(badge.slug);
  const readyData = customization.status === 'ready' ? customization.data : null;
  const isEligible =
    !isKnownPrivate &&
    (readyData === null || readyData.eligibleBadges.some((entry) => entry.slug === badge.slug));
  const isPrivate = isKnownPrivate || (readyData !== null && !isEligible);
  const isFeatured = readyData !== null && readyData.choices.featuredBadges.includes(badge.slug);
  const slotsFull =
    readyData !== null &&
    !isFeatured &&
    readyData.choices.featuredBadges.length >= readyData.limits.featured;
  const unlockedOptions =
    readyData === null
      ? []
      : readyData.options.filter(
          (option) => option.unlocked && option.unlockLabel === `Insignia ${badge.name}`,
        );
  const animateGem = mode === 'new' && !reducedMotion && badge.slug !== 'anfitrion';
  const edition = editionLabel(badge.edition);

  function handleContinue() {
    if (saving) return;
    if (hasMore) {
      setIndex((current) => current + 1);
      setSaveError(null);
      setJustFeaturedSlug(null);
      return;
    }
    onClose();
  }

  async function handleFeature() {
    if (!readyData || !badge || saving || isPrivate || isFeatured || slotsFull) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await saveMyProfileCustomization({
        ...readyData.choices,
        featuredBadges: [...readyData.choices.featuredBadges, badge.slug],
      });
      setCustomization({ status: 'ready', data: updated });
      setJustFeaturedSlug(badge.slug);
    } catch (error) {
      setSaveError(getApiError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root
      open
      modal
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-foreground/55 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby="badge-earned-description"
          className="fixed top-1/2 left-1/2 z-[70] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[20px] border-[1.5px] border-foreground bg-card text-card-foreground shadow-pop-lg outline-none"
        >
          <Dialog.Close asChild>
            <button
              aria-label="Cerrar"
              className="absolute top-3.5 right-3.5 z-10 inline-flex size-11 items-center justify-center rounded-md border-[1.5px] border-foreground bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              disabled={saving}
              type="button"
            >
              <X aria-hidden="true" className="size-4" strokeWidth={2.3} />
            </button>
          </Dialog.Close>

          <div className="relative flex flex-col items-center px-6 pt-8 pb-7 text-center sm:px-9 sm:pt-9 sm:pb-8">
            <div aria-hidden="true" className="pointer-events-none hidden sm:block">
              {CONFETTI.map((classes, idx) => (
                <span key={idx} className={cn('absolute rounded-[2px]', classes)} />
              ))}
            </div>

            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-link">
              {mode === 'new' ? 'Nueva insignia' : 'Insignia ganada'}
              {badges.length > 1 ? ` · ${index + 1} de ${badges.length}` : ''}
            </p>

            <div className="relative mt-3 flex size-44 items-center justify-center sm:size-56">
              <span
                aria-hidden="true"
                className="absolute -inset-2 rounded-full"
                style={{
                  background:
                    'repeating-conic-gradient(color-mix(in srgb, var(--accent) 35%, transparent) 0 6deg, transparent 6deg 20deg)',
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-3 rounded-full border-[3px] border-destructive/40"
              />
              {animateGem ? (
                <div
                  aria-hidden="true"
                  className="relative size-36 sm:size-48"
                  key={`${badge.slug}-${badge.edition}`}
                >
                  <DotLottieReact
                    autoplay
                    loop={false}
                    marker="entrada"
                    src={gemPath(badge.slug, 'lottie')}
                    style={{ height: '100%', width: '100%' }}
                  />
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- static gem svg from /public
                <img
                  alt=""
                  className="relative size-36 shrink-0 sm:size-48"
                  height={192}
                  src={gemPath(badge.slug, 'svg')}
                  width={192}
                />
              )}
            </div>

            <Dialog.Title className="mt-3 text-3xl font-extrabold leading-none tracking-[-0.04em] text-foreground sm:text-4xl">
              {badge.name}
            </Dialog.Title>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold',
                  RARITY_TONE[badge.rarity],
                )}
              >
                {RARITY_LABEL[badge.rarity]}
              </span>
              {badge.tier ? (
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold',
                    TIER_TONE[badge.tier],
                  )}
                >
                  {TIER_LABEL[badge.tier]}
                </span>
              ) : null}
              {edition ? (
                <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-extrabold text-foreground">
                  {edition}
                </span>
              ) : null}
            </div>

            <Dialog.Description
              className="mt-3 max-w-[38ch] text-sm font-medium leading-relaxed text-muted-foreground sm:text-[15px]"
              id="badge-earned-description"
            >
              {badge.description
                ? `${badge.description}${mode === 'review' ? ` Ganada en ${monthYear(badge.earnedAt)}.` : ''}`
                : `Ganada en ${monthYear(badge.earnedAt)}.`}
            </Dialog.Description>

            {unlockedOptions.length > 0 ? (
              <div className="mt-3.5 flex flex-col gap-2">
                {unlockedOptions.map((option) => (
                  <div
                    key={option.id}
                    className="inline-flex items-center gap-2.5 rounded-xl border-[1.5px] border-foreground bg-pastel-lime px-3.5 py-2.5 text-left text-sm font-bold text-success-ink"
                  >
                    <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={3} />
                    <span>{unlockText(option)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {isPrivate ? (
              <p className="mt-3.5 max-w-[40ch] rounded-xl border-[1.5px] border-line bg-muted/60 px-3.5 py-2.5 text-sm font-medium text-muted-foreground">
                Esta insignia es solo para vos: los reportes siguen siendo anónimos y no aparece en
                tu perfil público.
              </p>
            ) : null}

            <div className="mt-5 flex w-full flex-col-reverse items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:items-center">
              <Button
                className="min-h-11"
                disabled={saving}
                onClick={handleContinue}
                variant="outline"
              >
                {hasMore ? 'Siguiente' : 'Seguir'}
              </Button>

              {!isPrivate ? (
                isFeatured ? (
                  <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-[1.5px] border-foreground bg-pastel-green px-4 py-2 text-sm font-bold text-success-ink">
                    <Check aria-hidden="true" className="size-4" strokeWidth={2.8} />
                    {justFeaturedSlug === badge.slug
                      ? 'Destacada en tu perfil'
                      : 'Ya está destacada'}
                  </span>
                ) : slotsFull ? (
                  <Button asChild className="min-h-11">
                    <Link href="/mi-espacio/configuracion#perfil-publico">
                      <Star aria-hidden="true" className="size-4" />
                      Configurar destacadas
                    </Link>
                  </Button>
                ) : customization.status === 'error' ? (
                  <Button asChild className="min-h-11">
                    <Link href="/mi-espacio/configuracion#perfil-publico">
                      <Star aria-hidden="true" className="size-4" />
                      Destacar en mi perfil
                    </Link>
                  </Button>
                ) : (
                  <Button
                    className="min-h-11"
                    disabled={saving || customization.status === 'loading'}
                    onClick={handleFeature}
                  >
                    <Star aria-hidden="true" className="size-4" />
                    {saving ? 'Guardando…' : 'Destacar en mi perfil'}
                  </Button>
                )
              ) : null}
            </div>

            {saveError ? (
              <p className="mt-3 text-sm font-semibold text-destructive-ink" role="alert">
                {saveError}
              </p>
            ) : null}

            {!isPrivate && slotsFull && readyData ? (
              <p className="mt-2.5 text-xs font-medium text-muted-foreground">
                Ya tenés {readyData.limits.featured} insignias destacadas. Podés cambiarlas en tu
                perfil.
              </p>
            ) : null}

            {!isPrivate && readyData && !readyData.choices.showLevelAndBadges ? (
              <p className="mt-2.5 text-xs font-medium text-muted-foreground">
                Tu perfil público tiene ocultos tu nivel e insignias; podés activarlos en
                Configuración.
              </p>
            ) : null}

            {badge.nextTier ? (
              <p className="mt-3 text-xs font-semibold text-muted-foreground">
                Próximo grado: {TIER_LABEL[badge.nextTier.tier].toLowerCase()}, con{' '}
                {badge.nextTier.target} {badge.nextTier.unit}
              </p>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
