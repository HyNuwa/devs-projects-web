import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { NoticeForm } from './NoticeForm';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: { user: { id: string }; isLoading: boolean }) => unknown) =>
    select({ user: { id: 'author' }, isLoading: false }),
}));
vi.mock('@/components/events/event-page-parts', () => ({
  useFacultyOptions: () => ({ faculties: [{ id: 'faculty', label: 'FI' }] }),
}));
vi.mock('./ClassifiedsListing', () => ({
  useClassifiedSubjects: () => [{ id: 'algebra', name: 'Álgebra' }],
}));
afterEach(cleanup);

it('switches between the four intents without exposing irrelevant controls', async () => {
  render(<NoticeForm />);
  const intent = screen.getByLabelText('¿Qué querés publicar?');
  expect(screen.getByLabelText('Fotos')).toBeInTheDocument();
  expect(screen.getByLabelText('Estado')).toBeInTheDocument();
  await userEvent.selectOptions(intent, 'SEEK_ITEM');
  expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument();
  await userEvent.selectOptions(intent, 'OFFER_TUTORING');
  expect(screen.queryByLabelText('Fotos')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Materias')).toBeInTheDocument();
  await userEvent.selectOptions(intent, 'SEEK_TUTORING');
  expect(screen.getByLabelText('Modalidad')).toBeInTheDocument();
});
