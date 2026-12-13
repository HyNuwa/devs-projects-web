import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FollowedSubjects } from './FollowedSubjects';
import { SubjectFollowControl } from '@/components/subjects/SubjectFollowControl';
import {
  getFollowedSubjects,
  recordSubjectView,
  setSubjectFollowed,
} from '@/lib/subject-follows-client';

vi.mock('@/lib/subject-follows-client', () => ({
  getFollowedSubjects: vi.fn(),
  recordSubjectView: vi.fn(),
  setSubjectFollowed: vi.fn(),
}));
let user: { id: string } | null = { id: 'owner' };
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: unknown) => unknown) => select({ user, isLoading: false }),
}));
const follow = {
  subject: { id: 's1', code: 'ALG', name: 'Álgebra' },
  resourceCount: 8,
  noveltyCount: 2,
  followedAt: '2026-12-01T12:00:00Z',
  lastViewedAt: '2026-12-02T12:00:00Z',
};
const result = (data = [follow]) => ({
  data,
  meta: { page: 1, limit: 6, total: data.length, totalPages: data.length ? 1 : 0 },
});
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  user = { id: 'owner' };
  vi.mocked(getFollowedSubjects).mockResolvedValue(result());
});

it('shows real resource and novelty counts and can unfollow without navigating to a public profile', async () => {
  vi.mocked(setSubjectFollowed).mockResolvedValue({ following: false });
  render(<FollowedSubjects />);
  expect(await screen.findByText('8 recursos')).toBeInTheDocument();
  expect(screen.getByText('2 novedades')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Álgebra/ })).toHaveAttribute('href', '/materias/ALG');
  vi.mocked(getFollowedSubjects).mockResolvedValue(result([]));
  await userEvent.click(screen.getByRole('button', { name: 'Dejar de seguir Álgebra' }));
  expect(setSubjectFollowed).toHaveBeenCalledWith('s1', false);
  expect(await screen.findByText('Todavía no seguís materias')).toBeInTheDocument();
  expect(document.querySelector('img')).toBeInTheDocument();
});

it('shows Al día for zero novelties and keeps the list when unfollow fails', async () => {
  vi.mocked(getFollowedSubjects).mockResolvedValue(result([{ ...follow, noveltyCount: 0 }]));
  vi.mocked(setSubjectFollowed).mockRejectedValue(new Error('offline'));
  render(<FollowedSubjects />);
  expect(await screen.findByText('Al día')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dejar de seguir Álgebra' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos dejar de seguir');
  expect(screen.getByText('8 recursos')).toBeInTheDocument();
});

it('does not invent counts for a failed read and retries independently', async () => {
  vi.mocked(getFollowedSubjects).mockRejectedValueOnce(new Error('offline'));
  render(<FollowedSubjects />);
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar Materias que sigo');
  expect(screen.queryByText(/0 recursos|Al día/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Materias que sigo' }));
  expect(await screen.findByText('Álgebra')).toBeInTheDocument();
});

it('retries the failed second page and shows its subjects', async () => {
  const secondPageFollow = {
    ...follow,
    subject: { id: 's2', code: 'FIS', name: 'Física' },
  };
  const meta = { page: 1, limit: 6, total: 7, totalPages: 2 };
  const firstPage = { data: [follow], meta };
  vi.mocked(getFollowedSubjects)
    .mockResolvedValueOnce(firstPage)
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(async (page) =>
      page === 2 ? { data: [secondPageFollow], meta: { ...meta, page: 2 } } : firstPage,
    );

  render(<FollowedSubjects />);
  expect(await screen.findByText('Álgebra')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar Materias que sigo');
  expect(getFollowedSubjects).toHaveBeenNthCalledWith(2, 2);

  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Materias que sigo' }));
  expect(getFollowedSubjects).toHaveBeenNthCalledWith(3, 2);
  expect(await screen.findByText('Física')).toBeInTheDocument();
  expect(screen.queryByText('Álgebra')).not.toBeInTheDocument();
  expect(screen.getByText('2 de 2')).toBeInTheDocument();
});

it('offers sign-in to signed-out visitors without recording their visits', () => {
  user = null;
  render(<SubjectFollowControl subjectId="s1" code="ALG" />);
  expect(screen.getByRole('link', { name: 'Seguir materia' })).toHaveAttribute(
    'href',
    '/auth/login?redirect=%2Fmaterias%2FALG',
  );
  expect(screen.getByRole('link', { name: 'Seguir materia' })).toHaveClass('min-h-12', 'text-base');
  expect(recordSubjectView).not.toHaveBeenCalled();
});

it('records the signed-in visit and toggles only the owner’s follow state', async () => {
  vi.mocked(recordSubjectView).mockResolvedValue({ following: true });
  vi.mocked(setSubjectFollowed).mockResolvedValue({ following: false });
  render(<SubjectFollowControl subjectId="s1" code="ALG" />);
  const followed = await screen.findByRole('button', { name: 'Dejar de seguir materia' });
  expect(followed).toHaveClass('min-h-12', 'text-base');
  await userEvent.click(followed);
  expect(recordSubjectView).toHaveBeenCalledWith('s1');
  expect(setSubjectFollowed).toHaveBeenCalledWith('s1', false);
  expect(await screen.findByRole('button', { name: 'Seguir materia' })).toHaveClass(
    'min-h-12',
    'text-base',
  );
});

it('retries an unavailable private state instead of pretending the subject is not followed', async () => {
  vi.mocked(recordSubjectView)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ following: false });
  render(<SubjectFollowControl subjectId="s1" code="ALG" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Reintentar seguimiento' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Seguir materia' })).toBeInTheDocument(),
  );
  expect(recordSubjectView).toHaveBeenCalledTimes(2);
});
