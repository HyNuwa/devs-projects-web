import { api } from '@/lib/api';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NoticeForm } from './NoticeForm';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: { user: { id: string }; isLoading: boolean }) => unknown) =>
    select({ user: { id: 'author' }, isLoading: false }),
}));
vi.mock('@/components/events/event-page-parts', () => ({
  useFacultyOptions: () => ({ faculties: [{ id: 'faculty', label: 'FI' }] }),
}));
beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 'algebra', name: 'Álgebra' }] });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

it('loads subjects only after choosing a tutoring intent', async () => {
  const get = vi.mocked(api.get);
  render(<NoticeForm />);
  const intent = screen.getByLabelText('¿Qué querés publicar?');
  expect(intent).toHaveValue('SELL');
  expect(get).not.toHaveBeenCalledWith('/subjects');

  await userEvent.selectOptions(intent, 'SEEK_ITEM');
  expect(screen.queryByLabelText('Materias')).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalledWith('/subjects');

  await userEvent.selectOptions(intent, 'SEEK_TUTORING');
  expect(await screen.findByRole('option', { name: 'Álgebra' })).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Materias'), 'algebra');
  expect(screen.getByLabelText('Materias')).toHaveValue(['algebra']);
  expect(get.mock.calls.map(([path]) => path)).toEqual(['/subjects']);
});

it('retries the required tutoring subject catalog without losing the entered draft', async () => {
  const get = vi
    .spyOn(api, 'get')
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ data: [{ id: 'algebra', name: 'Álgebra', code: 'A1' }] });
  render(<NoticeForm />);
  await userEvent.type(screen.getByLabelText('Título'), 'Tutorías en grupo');
  await userEvent.selectOptions(screen.getByLabelText('¿Qué querés publicar?'), 'OFFER_TUTORING');
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las materias.');
  expect(screen.getByLabelText('Materias')).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Descripción'), 'Preparamos el final.');

  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  expect(await screen.findByRole('option', { name: 'Álgebra · A1' })).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Materias'), 'algebra');
  expect(screen.getByLabelText('Materias')).toHaveValue(['algebra']);
  expect(screen.getByLabelText('Título')).toHaveValue('Tutorías en grupo');
  expect(screen.getByLabelText('Descripción')).toHaveValue('Preparamos el final.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(get.mock.calls.map(([path]) => path)).toEqual(['/subjects', '/subjects']);
});
