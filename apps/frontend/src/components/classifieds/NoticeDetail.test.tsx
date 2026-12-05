import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { NoticeDetail } from './NoticeDetail';
import { api } from '@/lib/api';

const mock = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: { user: typeof mock.user; isLoading: boolean }) => unknown) =>
    select({ user: mock.user, isLoading: false }),
}));
vi.mock('@/components/moderation/ReportDialog', () => ({ ReportDialog: () => null }));
vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mock.user = null;
});

const notice = {
  id: 'notice',
  title: 'Álgebra',
  description: 'Clases con ejercicios.',
  intent: 'OFFER_TUTORING',
  authorId: 'author',
  author: { username: 'tutora' },
  faculty: { shortName: 'FI' },
  photos: [],
  subjects: [{ subject: { id: 'algebra', name: 'Álgebra' } }],
  price: null,
  modality: 'VIRTUAL',
  schedule: 'Martes',
  saved: false,
};

it('retries a failed notice request in place and renders the recovered notice', async () => {
  const user = userEvent.setup();
  vi.mocked(api.get)
    .mockRejectedValueOnce({ response: { status: 503 } })
    .mockRejectedValueOnce(new Error('Network Error'))
    .mockResolvedValueOnce({ data: notice });
  render(<NoticeDetail id="notice" />);

  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el aviso.');
  await user.click(screen.getByRole('button', { name: 'Reintentar' }));
  await user.click(await screen.findByRole('button', { name: 'Reintentar' }));

  expect(await screen.findByRole('heading', { name: notice.title, level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(vi.mocked(api.get).mock.calls).toEqual([
    ['/classifieds/notice'],
    ['/classifieds/notice'],
    ['/classifieds/notice'],
  ]);
});

it.each([400, 404])('shows an unavailable notice without retry on HTTP %s', async (status) => {
  vi.mocked(api.get).mockRejectedValueOnce({ response: { status } });
  render(<NoticeDetail id="notice" />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Aviso no disponible.');
  expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
});

it.each([
  ['the notice id', 'another-notice', null],
  ['the viewer', 'notice', { id: 'reader' }],
] as const)('clears a previous failure when %s changes', async (_, nextId, nextViewer) => {
  vi.mocked(api.get)
    .mockRejectedValueOnce({ response: { status: 404 } })
    .mockResolvedValueOnce({ data: { ...notice, id: nextId } });
  const { rerender } = render(<NoticeDetail id="notice" />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Aviso no disponible.');
  mock.user = nextViewer;
  rerender(<NoticeDetail id={nextId} />);

  expect(await screen.findByRole('heading', { name: notice.title, level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(api.get).toHaveBeenLastCalledWith(`/classifieds/${nextId}`);
});

it('returns visitors to the aviso after login and never requests the contact automatically', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: notice });
  render(<NoticeDetail id="notice" />);
  expect(await screen.findByRole('link', { name: 'Contactar' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fclasificados%2Fnotice',
  );
  expect(api.post).not.toHaveBeenCalled();
});

it('reveals only the selected channel after a separate signed-in request', async () => {
  mock.user = { id: 'reader' };
  vi.mocked(api.get).mockResolvedValue({ data: notice });
  vi.mocked(api.post).mockResolvedValue({
    data: { method: 'EMAIL', href: 'mailto:tutora@example.test' },
  });
  render(<NoticeDetail id="notice" />);
  const contact = await screen.findByRole('button', { name: 'Contactar' });
  expect(api.post).not.toHaveBeenCalled();
  await userEvent.click(contact);
  expect(api.post).toHaveBeenCalledWith('/classifieds/notice/contact');
  expect(await screen.findByRole('link', { name: 'Abrir Correo electrónico' })).toHaveAttribute(
    'href',
    'mailto:tutora@example.test',
  );
});

const item = {
  ...notice,
  id: 'calc',
  title: 'Calculadora Casio fx-991',
  description: 'Funciona perfecto.',
  intent: 'SELL',
  category: 'CALCULATORS',
  condition: 'Como nuevo',
  delivery: 'En la facultad',
  price: 35000,
  priceMode: 'FIXED',
  modality: null,
  schedule: null,
  subjects: [],
  photos: [
    { id: 'p1', position: 0 },
    { id: 'p2', position: 1 },
  ],
  author: { username: 'nico.b', displayName: 'Nico B.', avatarUrl: null },
  faculty: { id: 'fi', shortName: 'FI' },
  createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  expiresAt: new Date(Date.now() + 30 * 86_400_000 - 60_000).toISOString(),
};

function mockItem(similar: Record<string, unknown>[]) {
  vi.mocked(api.get).mockImplementation(async (path: string) => {
    if (path === '/classifieds/calc') return { data: item };
    if (path === '/classifieds') return { data: { items: similar, nextOffset: null } };
    throw new Error(`Unexpected request: ${path}`);
  });
}

it('shows the item ficha with gallery, facts, seller and similar notices', async () => {
  mockItem([
    { ...item, id: 'calc', title: 'Calculadora Casio fx-991' },
    { ...item, id: 'other', title: 'Casio fx-570 usada', photos: [] },
  ]);
  render(<NoticeDetail id="calc" />);

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Calculadora Casio fx-991' }),
  ).toBeInTheDocument();
  const crumbs = screen.getByRole('navigation', { name: 'Ruta' });
  expect(within(crumbs).getByRole('link', { name: 'Calculadoras' })).toHaveAttribute(
    'href',
    '/clasificados?tab=items&category=CALCULATORS',
  );
  const main = screen.getByRole('img', { name: 'Foto 1 de 2 del aviso' });
  await userEvent.click(screen.getByRole('button', { name: 'Ver foto 2' }));
  expect(main).toHaveAttribute('alt', 'Foto 2 de 2 del aviso');
  expect(screen.getByText('Como nuevo')).toBeInTheDocument();
  expect(screen.getByText('hace 2 horas · vence en 30 días')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver perfil de Nico B.' })).toHaveAttribute(
    'href',
    '/usuarios/nico.b',
  );
  const similar = await screen.findByRole('region', { name: 'Parecidos en Clasificados' });
  expect(within(similar).getByText('Casio fx-570 usada')).toBeInTheDocument();
  expect(within(similar).queryByText('Calculadora Casio fx-991')).not.toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith('/classifieds', {
    params: new URLSearchParams('tab=items&category=CALCULATORS'),
  });
  expect(document.body).not.toHaveTextContent(/WhatsApp|opini|estrella/i);
});

it('draws the availability grid from a composed tutoring schedule', async () => {
  vi.mocked(api.get).mockResolvedValue({
    data: { ...notice, schedule: 'Lun y Mié · Tarde · cerca del parcial' },
  });
  render(<NoticeDetail id="notice" />);

  const grid = await screen.findByRole('table', { name: 'Disponibilidad' });
  expect(within(grid).getByRole('cell', { name: 'Lun, Tarde: disponible' })).toBeInTheDocument();
  expect(within(grid).getByRole('cell', { name: 'Mar, Tarde: no indicado' })).toBeInTheDocument();
  expect(screen.getByText('cerca del parcial')).toBeInTheDocument();
});

it('shows a free-text tutoring schedule unchanged', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: notice });
  render(<NoticeDetail id="notice" />);

  expect(await screen.findByText('Martes')).toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Disponibilidad' })).not.toBeInTheDocument();
});
