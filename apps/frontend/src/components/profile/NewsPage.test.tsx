import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types/auth';
import { getMochilaNews, recordMochilaVisit } from '@/lib/mochila-news-client';
import { NewsPage } from './NewsPage';
import { SiteHeader } from '../layout/SiteHeader';

const navigation = vi.hoisted(() => ({ replace: vi.fn(), pathname: '/' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navigation.replace }),
  usePathname: () => navigation.pathname,
}));
vi.mock('../layout/UbicacionChip', () => ({ UbicacionChip: () => null }));
vi.mock('@/lib/mochila-news-client', () => ({
  getMochilaNews: vi.fn(),
  recordMochilaVisit: vi.fn(),
  MOCHILA_SUBJECTS_CHANGED: 'private-subjects-changed',
}));

const account = { id: 'account-a', username: 'max', displayName: 'Max', role: 'USER' } as User;
const items = [
  { id: 'material-1', kind: 'MATERIAL' as const, title: 'Parcial con grafos' },
  { id: 'review-1', kind: 'COURSE_REVIEW' as const, title: 'Compartieron una reseña de cursada' },
  {
    id: 'exam-1',
    kind: 'EXAM_EXPERIENCE' as const,
    title: 'Compartieron una experiencia de final',
  },
].map((item) => ({
  ...item,
  createdAt: '2026-12-09T13:00:00.000Z',
  subject: { id: 'subject-1', code: 'MD-1', name: 'Matemática Discreta' },
}));
const response = (page = 1, limit = 12, total = 15) => ({
  data: items,
  meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
});

beforeEach(() => {
  vi.resetAllMocks();
  navigation.pathname = '/';
  useAuthStore.setState({ user: account, isLoading: false });
  vi.mocked(getMochilaNews).mockImplementation(async (page = 1, limit = 3) =>
    response(page, limit),
  );
});
afterEach(cleanup);

it('does not mount private reads or a header control for visitors', async () => {
  useAuthStore.setState({ user: null, isLoading: false });
  render(
    <>
      <SiteHeader />
      <NewsPage />
    </>,
  );
  expect(screen.queryByRole('button', { name: /Novedades/ })).not.toBeInTheDocument();
  expect(getMochilaNews).not.toHaveBeenCalled();
  await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
});

it('shows an honest header total and an accessible preview without consuming visits', async () => {
  const user = userEvent.setup();
  render(<SiteHeader />);
  const trigger = await screen.findByRole('button', { name: 'Novedades, 15 publicaciones nuevas' });
  await user.click(trigger);
  const panel = screen.getByRole('dialog', { name: 'Novedades' });
  expect(await within(panel).findByRole('link', { name: /Parcial con grafos/ })).toHaveAttribute(
    'href',
    '/buscar?archivo=material-1',
  );
  expect(within(panel).getByRole('link', { name: /Ver todas las novedades/ })).toHaveAttribute(
    'href',
    '/mi-espacio/novedades',
  );
  expect(within(panel).queryByText(/Sin leer|Marcar todo/)).not.toBeInTheDocument();
  expect(getMochilaNews).toHaveBeenCalledWith(1, 3, { skipAuthRedirect: true });
  expect(recordMochilaVisit).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  await user.click(screen.getByRole('link', { name: /Ver todas las novedades/ }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('hides unavailable and zero badges, retries failures, and refreshes on subject changes', async () => {
  const user = userEvent.setup();
  vi.mocked(getMochilaNews).mockRejectedValue(new Error('offline'));
  render(<SiteHeader />);
  const trigger = screen.getByRole('button', { name: 'Novedades' });
  await user.click(trigger);
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus novedades');
  expect(trigger).not.toHaveTextContent('0');
  vi.mocked(getMochilaNews).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 3, total: 0, totalPages: 0 },
  });
  await user.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Estás al día con tus materias')).toBeInTheDocument();
  expect(trigger).not.toHaveTextContent('0');
  const previous = vi.mocked(getMochilaNews).mock.calls.length;
  act(() => window.dispatchEvent(new Event('private-subjects-changed')));
  await waitFor(() => expect(getMochilaNews).toHaveBeenCalledTimes(previous + 1));
});

it('renders the full private page with all three real destinations and bounded pagination', async () => {
  const user = userEvent.setup();
  render(<NewsPage />);
  expect(await screen.findByRole('link', { name: /Parcial con grafos/ })).toHaveAttribute(
    'href',
    '/buscar?archivo=material-1',
  );
  expect(screen.getByRole('link', { name: /Compartieron una reseña/ })).toHaveAttribute(
    'href',
    '/resenas/review-1',
  );
  expect(screen.getByRole('link', { name: /Compartieron una experiencia/ })).toHaveAttribute(
    'href',
    '/finales/exam-1',
  );
  expect(getMochilaNews).toHaveBeenCalledWith(1, 12, { skipAuthRedirect: false });
  expect(screen.getByText('15 publicaciones nuevas')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() =>
    expect(getMochilaNews).toHaveBeenLastCalledWith(2, 12, { skipAuthRedirect: false }),
  );
  expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  act(() => window.dispatchEvent(new Event('private-subjects-changed')));
  expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
  expect(recordMochilaVisit).not.toHaveBeenCalled();
});

it('shows loading, a shared error with retry, and an illustrated useful empty state', async () => {
  const user = userEvent.setup();
  let reject!: (error: Error) => void;
  vi.mocked(getMochilaNews).mockReturnValueOnce(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  render(<NewsPage />);
  expect(screen.getByRole('status')).toHaveTextContent('Cargando novedades');
  await act(async () => reject(new Error('offline')));
  expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cargar tus novedades');
  vi.mocked(getMochilaNews).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
  });
  await user.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Estás al día con tus materias')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a mi mochila' })).toHaveAttribute(
    'href',
    '/mi-espacio/mochila',
  );
});

it('does not steal focus from the return link when the initial news request finishes', async () => {
  let resolve!: (value: ReturnType<typeof response>) => void;
  vi.mocked(getMochilaNews).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  render(<NewsPage />);
  const returnLink = screen.getByRole('link', { name: 'Mi mochila' });
  returnLink.focus();
  await act(async () => resolve(response()));
  expect(returnLink).toHaveFocus();
});

it('restores results focus when keyboard pagination returns to page one', async () => {
  const user = userEvent.setup();
  render(<NewsPage />);
  const next = await screen.findByRole('button', { name: 'Siguiente' });
  next.focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Tus materias' })).toHaveFocus();
  screen.getByRole('button', { name: 'Anterior' }).focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Tus materias' })).toHaveFocus();
});

it('recovers to page one when publications disappear and the current page is out of range', async () => {
  const user = userEvent.setup();
  vi.mocked(getMochilaNews)
    .mockResolvedValueOnce(response(1, 12, 13))
    .mockResolvedValueOnce({ ...response(2, 12, 12), data: [] })
    .mockResolvedValueOnce(response(1, 12, 12));
  render(<NewsPage />);
  await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
  await waitFor(() => expect(getMochilaNews).toHaveBeenCalledTimes(3));
  expect(getMochilaNews).toHaveBeenLastCalledWith(1, 12, { skipAuthRedirect: false });
  expect(await screen.findByRole('link', { name: /Parcial con grafos/ })).toBeInTheDocument();
  expect(screen.getByText('12 publicaciones nuevas')).toBeInTheDocument();
  expect(screen.queryByText('Estás al día con tus materias')).not.toBeInTheDocument();
});

it('discards old-account responses in both surfaces and drops them on sign-out', async () => {
  const pending: Array<(data: ReturnType<typeof response>) => void> = [];
  vi.mocked(getMochilaNews).mockImplementation(
    () => new Promise((resolve) => pending.push(resolve)),
  );
  render(
    <>
      <SiteHeader />
      <NewsPage />
    </>,
  );
  expect(pending).toHaveLength(2);
  act(() => useAuthStore.setState({ user: { ...account, id: 'account-b', username: 'ana' } }));
  expect(pending).toHaveLength(4);
  await act(async () => {
    pending[0](response());
    pending[1](response());
  });
  expect(screen.queryByText('Parcial con grafos')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /15 publicaciones nuevas/ })).not.toBeInTheDocument();
  await act(async () => {
    pending[2]({ ...response(), data: [] });
    pending[3]({ ...response(), data: [] });
  });
  expect(screen.queryByText('Parcial con grafos')).not.toBeInTheDocument();
  act(() => useAuthStore.setState({ user: null }));
  expect(screen.queryByRole('button', { name: /Novedades/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Novedades' })).not.toBeInTheDocument();
});
