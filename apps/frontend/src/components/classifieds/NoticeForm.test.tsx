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

it('shows Spanish inline errors for required fields on an empty submission', async () => {
  render(<NoticeForm />);
  const publish = screen.getByRole('button', { name: 'Publicar aviso' });

  await userEvent.click(publish);

  expect(screen.getByLabelText('Título')).toHaveAccessibleDescription('Ingresá un título.');
  expect(screen.getByLabelText('Descripción')).toHaveAccessibleDescription(
    'Ingresá una descripción.',
  );
  expect(screen.getByLabelText('Facultad')).toHaveAccessibleDescription('Elegí una facultad.');
  expect(
    screen.getByLabelText('Confirmo que mi aviso cumple las normas.'),
  ).toHaveAccessibleDescription('Confirmá que tu aviso cumple las normas.');
});

it('shows a Spanish inline error for a non-integer price', async () => {
  render(<NoticeForm />);
  const price = screen.getByLabelText('Precio en pesos');
  await userEvent.type(price, '1.5');

  await userEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));

  expect(price).toHaveAccessibleDescription('Ingresá un precio entero mayor que cero.');
});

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
