import { cleanup, render, screen } from '@testing-library/react';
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
