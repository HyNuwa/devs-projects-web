import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';

import type { MyBadges } from '@/lib/badges-client';

const mocks = vi.hoisted(() => ({
  badges: vi.fn(),
  seen: vi.fn(),
  customization: vi.fn(),
  reducedMotion: false,
}));

vi.mock('@/lib/badges-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/badges-client')>()),
  getMyBadges: mocks.badges,
  markBadgesSeen: mocks.seen,
}));
vi.mock('@/lib/profile-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile-client')>()),
  getMyProfileCustomization: mocks.customization,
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

import { BadgesSection } from './BadgesSection';

it('filters earned and pending badges while retaining the existing gem artwork', async () => {
  const user = userEvent.setup();
  mocks.badges.mockResolvedValue({
    ...badges,
    earned: badges.earned.map((badge) => ({ ...badge, seen: true })),
  });
  render(<BadgesSection />);
  await screen.findByRole('list', { name: 'Insignias ganadas' });
  await user.click(screen.getByRole('button', { name: /^Ganadas/ }));
  expect(screen.queryByRole('list', { name: 'Insignias por ganar' })).not.toBeInTheDocument();
  expect(
    screen.getByRole('list', { name: 'Insignias ganadas' }).querySelector('img'),
  ).toHaveAttribute('src', expect.stringContaining('/gema/'));
  await user.click(screen.getByRole('button', { name: /^Por ganar/ }));
  expect(screen.queryByRole('list', { name: 'Insignias ganadas' })).not.toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Insignias por ganar' })).toBeInTheDocument();
});

const badges: MyBadges = {
  earned: [
    {
      slug: 'primer-aporte',
      name: 'Primer aporte',
      rarity: 'COMUN',
      tier: null,
      edition: 0,
      earnedAt: '2026-03-10T12:00:00.000Z',
      seen: true,
    },
    {
      slug: 'trotamaterias',
      name: 'Trotamaterias',
      rarity: 'COMUN',
      tier: 'BRONCE',
      edition: 0,
      earnedAt: '2026-08-02T12:00:00.000Z',
      seen: false,
    },
    {
      slug: 'mesa-de-diciembre',
      name: 'Mesa de diciembre',
      rarity: 'TEMPORADA',
      tier: null,
      edition: 2025,
      earnedAt: '2025-12-20T12:00:00.000Z',
      seen: true,
    },
  ],
  pending: [
    {
      slug: 'salvavidas',
      name: 'Salvavidas',
      rarity: 'RARA',
      description: 'Un material tuyo llega a 50 «Me sirvió» (plata: 150, oro: 400).',
    },
  ],
  closest: [
    {
      slug: 'salvavidas',
      name: 'Salvavidas',
      tier: 'BRONCE',
      current: 38,
      target: 50,
      missing: 'Te faltan 12 «Me sirvió»',
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.reducedMotion = false;
  mocks.badges.mockResolvedValue(badges);
  mocks.seen.mockResolvedValue(undefined);
  mocks.customization.mockResolvedValue({
    choices: {
      avatarCat: null,
      accent: null,
      background: null,
      frame: null,
      banner: null,
      theme: null,
      titleBadge: null,
      featuredBadges: [],
      pinned: [],
      showLevelAndBadges: true,
    },
    options: [],
    limits: { pins: 0, featured: 3, titleUnlocked: false },
    eligibleBadges: [
      { slug: 'primer-aporte', name: 'Primer aporte', rarity: 'COMUN', tier: null, edition: 0 },
      { slug: 'trotamaterias', name: 'Trotamaterias', rarity: 'COMUN', tier: 'BRONCE', edition: 0 },
      {
        slug: 'mesa-de-diciembre',
        name: 'Mesa de diciembre',
        rarity: 'TEMPORADA',
        tier: null,
        edition: 2025,
      },
    ],
    pinnedItems: [],
  });
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduce') ? mocks.reducedMotion : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

describe('BadgesSection («Tu progreso»)', () => {
  it('does not mark unseen earned badges while their group is filtered out', async () => {
    let reveal = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          reveal = () =>
            callback(
              [{ isIntersecting: true } as IntersectionObserverEntry],
              {} as IntersectionObserver,
            );
        }
        observe() {}
        disconnect() {}
      },
    );
    const user = userEvent.setup();
    render(<BadgesSection />);
    await screen.findByRole('list', { name: 'Insignias ganadas' });
    await user.click(screen.getByRole('button', { name: 'Por ganar' }));
    await act(async () => reveal());
    expect(mocks.seen).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Ganadas' }));
    await waitFor(() => expect(mocks.seen).toHaveBeenCalledTimes(1));
  });
  it('renders the static Anfitrión gem when it has just been earned', async () => {
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: [
        {
          slug: 'anfitrion',
          name: 'Anfitrión',
          rarity: 'RARA',
          tier: null,
          edition: 0,
          earnedAt: '2026-08-02T12:00:00.000Z',
          seen: false,
        },
      ],
    });
    const user = userEvent.setup();
    render(<BadgesSection />);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/insignias/gema/anfitrion.svg',
    );
    expect(screen.queryByTestId('lottie')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Seguir' }));
    const item = within(await screen.findByRole('list', { name: 'Insignias ganadas' })).getByRole(
      'listitem',
    );
    expect(item).toHaveTextContent('Anfitrión');
    expect(item.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/insignias/gema/anfitrion.svg',
    );
    expect(screen.queryByTestId('lottie')).not.toBeInTheDocument();
  });
  it('lists earned insignias with rarity, grado, edición and month', async () => {
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: badges.earned.map((badge) => ({ ...badge, seen: true })),
    });
    render(<BadgesSection />);

    const earned = await screen.findByRole('list', { name: 'Insignias ganadas' });
    const items = within(earned).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveTextContent('Trotamaterias');
    expect(items[1]).toHaveTextContent('Bronce');
    expect(items[1]).toHaveTextContent('Común');
    expect(items[1]).toHaveTextContent('Ganada · ago 2026');
    expect(items[2]).toHaveTextContent('Edición 2025');
    expect(items[2]).toHaveTextContent('De temporada');
  });

  it('lists pending insignias with their criterion', async () => {
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: badges.earned.map((badge) => ({ ...badge, seen: true })),
    });
    render(<BadgesSection />);

    const pending = await screen.findByRole('list', { name: 'Insignias por ganar' });
    expect(within(pending).getByRole('listitem')).toHaveTextContent(
      'Un material tuyo llega a 50 «Me sirvió»',
    );
  });

  it('opens the celebration dialog for unseen insignias and lets clicking any earned badge reopen it', async () => {
    const user = userEvent.setup();
    render(<BadgesSection />);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Nueva insignia');
    expect(dialog).toHaveTextContent('Trotamaterias');
    await user.click(within(dialog).getByRole('button', { name: 'Seguir' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const card = screen.getByRole('button', { name: /Primer aporte/ });
    await user.click(card);
    const reviewDialog = await screen.findByRole('dialog');
    expect(reviewDialog).toHaveTextContent('Insignia ganada');
    expect(reviewDialog).toHaveTextContent('Primer aporte');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(card).toHaveFocus());
  });

  it('shows the closest insignias with their progress in words', async () => {
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: badges.earned.map((badge) => ({ ...badge, seen: true })),
    });
    render(<BadgesSection />);

    const closest = await screen.findByRole('list', { name: 'Las más cercanas' });
    expect(closest).toHaveTextContent('Salvavidas · Bronce');
    expect(closest).toHaveTextContent('Te faltan 12 «Me sirvió»');
    expect(
      within(closest).getByRole('progressbar', { name: 'Salvavidas: 38 de 50' }),
    ).toHaveAttribute('aria-valuenow', '76');
  });

  it('plays the entrada animation once for a newly earned insignia, then marks them seen', async () => {
    render(<BadgesSection />);

    const lottie = await screen.findByTestId('lottie');
    expect(lottie).toHaveAttribute('data-src', '/assets/insignias/gema/trotamaterias.lottie');
    expect(lottie).toHaveAttribute('data-marker', 'entrada');
    expect(lottie).toHaveAttribute('data-loop', 'false');
    expect(screen.getAllByTestId('lottie')).toHaveLength(1);
    await waitFor(() => expect(mocks.seen).toHaveBeenCalledTimes(1));
    expect(mocks.seen).toHaveBeenCalledWith([{ slug: 'trotamaterias', edition: 0 }]);
  });

  it('shows only the still gem when motion is reduced', async () => {
    mocks.reducedMotion = true;
    render(<BadgesSection />);

    await screen.findByRole('list', { name: 'Insignias ganadas' });
    expect(screen.queryByTestId('lottie')).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.seen).toHaveBeenCalledTimes(1));
  });

  it('does not mark anything when every insignia was already seen', async () => {
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: badges.earned.map((badge) => ({ ...badge, seen: true })),
    });
    render(<BadgesSection />);

    await screen.findByRole('list', { name: 'Insignias ganadas' });
    expect(mocks.seen).not.toHaveBeenCalled();
  });

  it('marks each unseen insignia seen only as its celebration is shown', async () => {
    const user = userEvent.setup();
    mocks.badges.mockResolvedValue({
      ...badges,
      earned: [
        { ...badges.earned[0], seen: false },
        { ...badges.earned[1], seen: false },
      ],
    });
    render(<BadgesSection />);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Primer aporte' })).toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.seen).toHaveBeenCalledWith([{ slug: 'primer-aporte', edition: 0 }]),
    );
    expect(mocks.seen).toHaveBeenCalledTimes(1);

    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getByRole('heading', { name: 'Trotamaterias' })).toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.seen).toHaveBeenCalledWith([{ slug: 'trotamaterias', edition: 0 }]),
    );
    expect(mocks.seen).toHaveBeenCalledTimes(2);
  });
});
