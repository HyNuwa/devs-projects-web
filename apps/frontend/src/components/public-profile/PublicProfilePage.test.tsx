import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getProfileContributions,
  getPublicProfile,
  type ContributionItem,
  type PublicProfile,
} from '@/lib/profile-client';

import { PublicProfilePage } from './PublicProfilePage';
const viewer = vi.hoisted(() => ({ username: null as string | null }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: unknown) => unknown) =>
    select({ user: viewer.username ? { username: viewer.username } : null }),
}));

vi.mock('@/lib/profile-client', () => ({
  getPublicProfile: vi.fn(),
  getProfileContributions: vi.fn(),
}));
vi.mock('@/components/discovery/MaterialPreviewDialog', () => ({
  MaterialPreviewDialog: ({ file }: { file: { title: string } }) => (
    <div role="dialog">Vista previa de {file.title}</div>
  ),
}));

const badge = (slug: string, name: string, tier: PublicProfile['badges'][number]['tier']) => ({
  slug,
  name,
  rarity: 'COMUN',
  tier,
  edition: 0,
});

const item = (type: ContributionItem['type'], id: string, title: string): ContributionItem => ({
  type,
  id,
  title,
  subject: { code: 'ALG', name: 'Álgebra' },
  createdAt: '2026-05-01T00:00:00.000Z',
  fileType: type === 'MATERIAL' ? 'pdf' : null,
  academicYear: type === 'MATERIAL' ? 2025 : null,
  resourceType: type === 'MATERIAL' ? 'RESUMEN' : null,
});

function profile(overrides: Partial<PublicProfile> = {}): PublicProfile {
  return {
    id: 'u-1',
    username: 'vale',
    displayName: 'Vale',
    bio: 'Estudio Informática.',
    memberSince: '2026-03',
    avatarUrl: null,
    avatarCat: 'gato-lentes',
    customization: {
      accent: 'coral',
      background: 'pixel',
      frame: 'marco-legendario',
      banner: 'banner-biblioteca',
      theme: null,
    },
    level: { number: 5, name: 'Siete vidas' },
    title: badge('salvavidas', 'Salvavidas', 'PLATA'),
    featured: [badge('trotamaterias', 'Trotamaterias', 'BRONCE')],
    badges: [
      badge('primer-aporte', 'Primer aporte', null),
      badge('salvavidas', 'Salvavidas', 'PLATA'),
      badge('trotamaterias', 'Trotamaterias', 'BRONCE'),
    ],
    pinned: [item('COURSE_REVIEW', 'r-1', 'Física I')],
    ...overrides,
  };
}

const reducedMotion = (matches: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('PublicProfilePage (/usuarios/[username])', () => {
  it('places the readable level chip outside the narrow portrait column', async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(profile());
    vi.mocked(getProfileContributions).mockResolvedValue({ items: [], page: 1, hasMore: false });
    const { container } = render(<PublicProfilePage username="vale" />);
    await screen.findByRole('heading', { name: 'Vale' });
    const chip = container.querySelector('[data-level-chip]');
    expect(chip).not.toBeNull();
    expect(chip?.parentElement).toBe(
      container.querySelector('[data-avatar]')?.parentElement?.parentElement,
    );
    expect(chip).toHaveTextContent('Nv. 5 · Siete vidas');
  });

  it('shows only the real helpfulness total in personal info, and real shared material cards', async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(
      profile({ helpfulnessTotal: 7, contributionCounts: { materials: 8, experiences: 1 } }),
    );
    vi.mocked(getProfileContributions)
      .mockReset()
      .mockResolvedValue({
        items: [
          {
            ...item('MATERIAL', 'final', 'Final de diciembre'),
            resourceType: 'FINAL',
            helpfulCount: 3,
          },
          {
            ...item('MATERIAL', 'note', 'Apunte de Álgebra'),
            resourceType: 'APUNTE',
            helpfulCount: 4,
          },
          item('EXAM_EXPERIENCE', 'exam', 'Final oral'),
        ],
        page: 1,
        hasMore: true,
      });
    render(<PublicProfilePage username="vale" />);
    const credential = await screen.findByRole('region', { name: 'Credencial DevsProject' });
    expect(within(credential).getByRole('heading', { level: 1, name: 'Vale' })).toBeVisible();
    expect(within(credential).getByText('7 veces «Me sirvió»')).toBeInTheDocument();
    expect(credential.querySelector('dl')).not.toBeInTheDocument();
    const list = screen.getByRole('region', { name: 'Aportes' });
    expect(
      within(list).getByRole('button', { name: 'Materiales 8' }).querySelector('svg'),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('combobox', { name: 'Ordenar aportes cargados' }),
    ).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /Ver los 8 materiales/ })).toBeInTheDocument();
    expect(within(list).getAllByRole('link', { name: 'Álgebra' })[0]).toHaveAttribute(
      'href',
      '/materias/ALG',
    );
    expect(within(list).getAllByText('Me sirvió')).toHaveLength(2);
    await userEvent.click(within(list).getByRole('button', { name: 'Experiencias 1' }));
    expect(within(list).queryByText('Me sirvió')).not.toBeInTheDocument();
  });
  it('separates cover, compact identity and a real counter row with owner actions', async () => {
    viewer.username = 'vale';
    render(<PublicProfilePage username="vale" />);
    const credential = await screen.findByRole('region', { name: 'Credencial DevsProject' });
    expect(credential.querySelector('[data-profile-cover]')).toBeInTheDocument();
    expect(credential.querySelectorAll('dt')).toHaveLength(0);
    expect(within(credential).queryByLabelText('Contadores públicos')).not.toBeInTheDocument();
    expect(screen.getByText('Así ven tu perfil los demás.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar perfil' })).toHaveAttribute(
      'href',
      '/mi-espacio/configuracion',
    );
    expect(within(credential).getByText(/@vale · Miembro desde/)).toBeInTheDocument();
  });
  it('keeps a neutral cover without a selected banner and shares card content tracks', async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(
      profile({
        customization: { accent: null, background: null, frame: null, banner: null, theme: null },
      }),
    );
    render(<PublicProfilePage username="vale" />);
    const credential = await screen.findByRole('region', { name: 'Credencial DevsProject' });
    expect(credential.querySelector('[data-profile-cover]')).toBeInTheDocument();
    expect(credential.querySelector('[data-banner]')).not.toBeInTheDocument();
    const contributions = screen.getByRole('region', { name: 'Aportes' });
    const card = await within(contributions).findByRole('button', { name: /Resumen de Álgebra/ });
    expect(card.closest('article')).toHaveClass('grid-rows-subgrid');
  });
  it('keeps the owner bar private and renders real type chips and counted tabs', async () => {
    render(<PublicProfilePage username="vale" />);
    const list = await screen.findByRole('region', { name: 'Aportes' });
    await within(list).findByRole('button', { name: /Resumen de Álgebra/ });
    expect(screen.queryByText('Así ven tu perfil los demás.')).not.toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Materiales 1' })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Experiencias 1' })).toBeInTheDocument();
    expect(within(list).getByText('Resumen')).toHaveClass('bg-pastel-lime');
    expect(within(list).getAllByText('Ver').length).toBeGreaterThan(0);
  });
  it('filters loaded public cards and scopes statistics instead of inventing totals', async () => {
    const user = userEvent.setup();
    render(<PublicProfilePage username="vale" />);
    const list = await screen.findByRole('region', { name: 'Aportes' });
    await within(list).findByRole('button', { name: /Resumen de Álgebra/ });
    await user.click(within(list).getByRole('button', { name: /Materiales/ }));
    expect(within(list).queryByRole('link', { name: /Física I/ })).not.toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /Resumen de Álgebra/ })).toBeInTheDocument();
    expect(
      screen.queryByText('Materiales y materias entre los aportes cargados.'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Donde más aporta' })).toBeInTheDocument();
    expect(screen.getAllByText(/Entre los aportes cargados/)[0]).toBeInTheDocument();
  });
  beforeEach(() => {
    viewer.username = null;
    reducedMotion(false);
    vi.mocked(getPublicProfile).mockReset().mockResolvedValue(profile());
    vi.mocked(getProfileContributions)
      .mockReset()
      .mockResolvedValueOnce({
        items: [
          item('MATERIAL', 'm-1', 'Resumen de Álgebra'),
          item('EXAM_EXPERIENCE', 'e-1', 'Física I'),
        ],
        page: 1,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        items: [item('COURSE_REVIEW', 'r-9', 'Química')],
        page: 2,
        hasMore: false,
      });
  });

  it('shows the header and the sections in order', async () => {
    render(<PublicProfilePage username="vale" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Vale' })).toBeInTheDocument();
    expect(screen.queryByText('CREDENCIAL DEVSPROJECT')).not.toBeInTheDocument();
    expect(screen.getByText('Siete vidas').parentElement).toHaveTextContent('Nv. 5 · Siete vidas');
    expect(screen.getByText('@vale · Miembro desde marzo de 2026')).toBeInTheDocument();
    expect(screen.getByText('Salvavidas', { selector: '[data-title]' })).toBeInTheDocument();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      'Aportes fijados',
      'Aportes',
      'Insignias destacadas',
      'Insignias',
      'Donde más aporta',
    ]);
    expect(
      within(screen.getByRole('region', { name: 'Insignias destacadas' })).getByText(
        'Trotamaterias',
      ),
    ).toBeInTheDocument();
  });

  it('applies the customization', async () => {
    const { container } = render(<PublicProfilePage username="vale" />);
    await screen.findByRole('heading', { level: 1 });

    const root = container.querySelector('[data-profile-root]') as HTMLElement;
    expect(root.className).toMatch(/bg-pixel/);
    expect(root.style.getPropertyValue('--profile-accent')).toBe('var(--dp-pink)');
    expect(container.querySelector('img[data-banner]')).toHaveAttribute(
      'src',
      '/assets/perfil/banners/banner-biblioteca.webp',
    );
    const avatar = container.querySelector('img[data-avatar]') as HTMLElement;
    expect(avatar).toHaveAttribute('src', '/avatars/gato-lentes.webp');
    expect(avatar.className).toMatch(/frame-marco-legendario/);
  });

  it('hides nivel, insignias and título when the student turned them off, keeping the frame', async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(
      profile({ level: null, title: null, featured: [], badges: [] }),
    );
    const { container } = render(<PublicProfilePage username="vale" />);

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/Nv\. /)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Insignias destacadas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Insignias' })).not.toBeInTheDocument();
    expect((container.querySelector('img[data-avatar]') as HTMLElement).className).toMatch(
      /frame-marco-legendario/,
    );
  });

  it('lists contributions with a material preview and links, and loads more', async () => {
    const user = userEvent.setup();
    render(<PublicProfilePage username="vale" />);

    const pinned = await screen.findByRole('region', { name: 'Aportes fijados' });
    expect(within(pinned).getByRole('link', { name: /Física I/ })).toHaveAttribute(
      'href',
      '/resenas/r-1',
    );
    const list = screen.getByRole('region', { name: 'Aportes' });
    await user.click(within(list).getByRole('button', { name: /Experiencias/ }));
    expect(await within(list).findByRole('link', { name: /Física I/ })).toHaveAttribute(
      'href',
      '/finales/e-1',
    );
    await user.click(within(list).getByRole('button', { name: /Materiales/ }));
    await user.click(within(list).getByRole('button', { name: /Resumen de Álgebra/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Vista previa de Resumen de Álgebra');

    await user.click(within(list).getByRole('button', { name: 'Cargar más aportes' }));
    await user.click(within(list).getByRole('button', { name: /Experiencias/ }));
    expect(await within(list).findByRole('link', { name: /Química/ })).toHaveAttribute(
      'href',
      '/resenas/r-9',
    );
    expect(getProfileContributions).toHaveBeenLastCalledWith('vale', 2);
    expect(
      within(list).queryByRole('button', { name: /Cargar más aportes/ }),
    ).not.toBeInTheDocument();
  });

  it('says so when the contributions fail to load, instead of an empty list', async () => {
    vi.mocked(getProfileContributions).mockReset().mockRejectedValue(new Error('falló'));
    render(<PublicProfilePage username="vale" />);

    const list = await screen.findByRole('region', { name: 'Aportes' });
    expect(await within(list).findByText('No pudimos cargar sus aportes.')).toBeInTheDocument();
    expect(within(list).queryByText(/Todavía no hay aportes/)).not.toBeInTheDocument();
  });

  it('shows a not-found state for an unknown username', async () => {
    vi.mocked(getPublicProfile).mockRejectedValue({ response: { status: 404 } });
    render(<PublicProfilePage username="nadie" />);

    expect(
      await screen.findByRole('heading', { name: 'No encontramos ese perfil' }),
    ).toBeInTheDocument();
  });

  it('animates the nivel-9 cat, and keeps it still under reduced motion', async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(profile({ avatarCat: 'gato-animado' }));
    const { container, unmount } = render(<PublicProfilePage username="vale" />);
    await screen.findByRole('heading', { level: 1 });
    const animated = container.querySelector('img[data-avatar]') as HTMLElement;
    expect(animated).toHaveAttribute('src', '/avatars/crema.webp');
    expect(animated.className).toMatch(/catAnimated/);
    unmount();

    reducedMotion(true);
    const still = render(<PublicProfilePage username="vale" />);
    await screen.findByRole('heading', { level: 1 });
    expect(
      (still.container.querySelector('img[data-avatar]') as HTMLElement).className,
    ).not.toMatch(/catAnimated/);
  });
});
