import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EarnedBadge } from '@/lib/badges-client';
import type { MyProfileCustomization } from '@/lib/profile-client';

const mocks = vi.hoisted(() => ({
  getCustomization: vi.fn(),
  saveCustomization: vi.fn(),
}));

vi.mock('@/lib/profile-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile-client')>()),
  getMyProfileCustomization: mocks.getCustomization,
  saveMyProfileCustomization: mocks.saveCustomization,
}));

vi.mock('@lottiefiles/dotlottie-react', () => ({
  DotLottieReact: (props: { src: string; marker?: string; loop?: boolean; autoplay?: boolean }) => (
    <div
      data-autoplay={String(props.autoplay)}
      data-loop={String(props.loop)}
      data-marker={props.marker}
      data-src={props.src}
      data-testid="lottie"
    />
  ),
}));

import { BadgeEarnedDialog } from './BadgeEarnedDialog';

const salvavidas: EarnedBadge = {
  slug: 'salvavidas',
  name: 'Salvavidas',
  description: 'Un material tuyo llega a 50 «Me sirvió» (plata: 150, oro: 400).',
  rarity: 'RARA',
  tier: 'BRONCE',
  nextTier: { tier: 'PLATA', target: 150, unit: '«Me sirvió»' },
  edition: 0,
  earnedAt: '2026-08-02T12:00:00.000Z',
  seen: false,
};

const baseCustomization: MyProfileCustomization = {
  choices: {
    avatarCat: 'max',
    accent: null,
    background: null,
    frame: null,
    banner: null,
    theme: null,
    titleBadge: null,
    featuredBadges: ['primer-aporte'],
    pinned: [],
    showLevelAndBadges: true,
  },
  options: [
    {
      id: 'marco-salvavidas',
      kind: 'frame',
      label: 'Marco Salvavidas',
      unlocked: true,
      unlockLabel: 'Insignia Salvavidas',
    },
  ],
  limits: { pins: 3, featured: 3, titleUnlocked: false },
  eligibleBadges: [
    { slug: 'primer-aporte', name: 'Primer aporte', rarity: 'COMUN', tier: null, edition: 0 },
    { slug: 'salvavidas', name: 'Salvavidas', rarity: 'RARA', tier: 'BRONCE', edition: 0 },
  ],
  pinnedItems: [],
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCustomization.mockResolvedValue(baseCustomization);
  mocks.saveCustomization.mockImplementation(async (choices) => ({
    ...baseCustomization,
    choices,
  }));
});

describe('BadgeEarnedDialog', () => {
  it('renders badge details, real cosmetic unlock, next tier, and entrada lottie', async () => {
    render(
      <BadgeEarnedDialog
        badges={[salvavidas]}
        mode="new"
        onClose={vi.fn()}
        reducedMotion={false}
      />,
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Nueva insignia');
    expect(dialog).toHaveTextContent('Salvavidas');
    expect(dialog).toHaveTextContent('Rara');
    expect(dialog).toHaveTextContent('Bronce');
    expect(dialog).toHaveTextContent('Un material tuyo llega a 50 «Me sirvió»');
    expect(await screen.findByText('Desbloqueaste Marco Salvavidas para tu avatar')).toBeVisible();
    expect(dialog).toHaveTextContent('Próximo grado: plata, con 150 «Me sirvió»');
    expect(screen.getByTestId('lottie')).toHaveAttribute(
      'data-src',
      '/assets/insignias/gema/salvavidas.lottie',
    );
  });

  it('uses static SVG gem when reduced motion is enabled', async () => {
    render(
      <BadgeEarnedDialog badges={[salvavidas]} mode="new" onClose={vi.fn()} reducedMotion={true} />,
    );

    const dialog = await screen.findByRole('dialog');
    expect(screen.queryByTestId('lottie')).not.toBeInTheDocument();
    expect(dialog.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/insignias/gema/salvavidas.svg',
    );
  });

  it('features an eligible badge on the public profile preserving other choices', async () => {
    const user = userEvent.setup();
    render(
      <BadgeEarnedDialog
        badges={[salvavidas]}
        mode="new"
        onClose={vi.fn()}
        reducedMotion={false}
      />,
    );

    const button = await screen.findByRole('button', { name: 'Destacar en mi perfil' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() =>
      expect(mocks.saveCustomization).toHaveBeenCalledWith({
        ...baseCustomization.choices,
        featuredBadges: ['primer-aporte', 'salvavidas'],
      }),
    );
    expect(await screen.findByText('Destacada en tu perfil')).toBeVisible();
  });

  it('keeps Ojo atento private and never offers featuring it', async () => {
    const ojoAtento: EarnedBadge = {
      slug: 'ojo-atento',
      name: 'Ojo atento',
      description: '10 reportes confirmados por moderación.',
      rarity: 'RARA',
      tier: null,
      nextTier: null,
      edition: 0,
      earnedAt: '2026-08-02T12:00:00.000Z',
      seen: false,
    };
    render(
      <BadgeEarnedDialog badges={[ojoAtento]} mode="new" onClose={vi.fn()} reducedMotion={false} />,
    );

    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: /Destacar/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Esta insignia es solo para vos/)).toBeVisible();
  });

  it('links to settings when all featured slots are already occupied', async () => {
    mocks.getCustomization.mockResolvedValue({
      ...baseCustomization,
      choices: {
        ...baseCustomization.choices,
        featuredBadges: ['primer-aporte', 'trotamaterias', 'constante'],
      },
    });
    render(
      <BadgeEarnedDialog
        badges={[salvavidas]}
        mode="new"
        onClose={vi.fn()}
        reducedMotion={false}
      />,
    );

    const link = await screen.findByRole('link', { name: 'Configurar destacadas' });
    expect(link).toHaveAttribute('href', '/mi-espacio/configuracion#perfil-publico');
    expect(screen.getByText(/Ya tenés 3 insignias destacadas/)).toBeVisible();
  });

  it('steps through multiple newly earned badges and closes after the last one', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const second: EarnedBadge = {
      slug: 'primer-aporte',
      name: 'Primer aporte',
      description: 'Tu primer material publicado.',
      rarity: 'COMUN',
      tier: null,
      nextTier: null,
      edition: 0,
      earnedAt: '2026-08-02T12:00:00.000Z',
      seen: false,
    };

    render(
      <BadgeEarnedDialog
        badges={[salvavidas, second]}
        mode="new"
        onClose={onClose}
        reducedMotion={false}
      />,
    );

    expect(await screen.findByText('Nueva insignia · 1 de 2')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Nueva insignia · 2 de 2')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Primer aporte' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows an accessible error when saving featured badge fails', async () => {
    mocks.saveCustomization.mockRejectedValue(new Error('No se pudo guardar'));
    const user = userEvent.setup();
    render(
      <BadgeEarnedDialog
        badges={[salvavidas]}
        mode="new"
        onClose={vi.fn()}
        reducedMotion={false}
      />,
    );

    const button = await screen.findByRole('button', { name: 'Destacar en mi perfil' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    expect(await screen.findByRole('alert')).toBeVisible();
  });
});
