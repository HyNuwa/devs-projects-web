import { api } from '@/lib/api';
import type { EditableNotice } from '@/lib/classifieds-client';
import { cleanup, render, screen, within } from '@testing-library/react';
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
  vi.unstubAllGlobals();
});

const intent = (name: string) => screen.getByRole('radio', { name });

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
  expect(screen.getByRole('radio', { name: 'Calculadoras' })).toHaveAccessibleDescription(
    'Elegí una categoría.',
  );
});

it('shows a Spanish inline error for a non-integer price', async () => {
  render(<NoticeForm />);
  const price = screen.getByLabelText('Precio en pesos');
  await userEvent.type(price, '1.5');

  await userEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));

  expect(price).toHaveAccessibleDescription('Ingresá un precio entero mayor que cero.');
});

it('numbers the sections and switches between the four intents without exposing irrelevant controls', async () => {
  render(<NoticeForm />);
  expect(intent('Vendo')).toBeChecked();
  expect(
    screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent),
  ).toEqual(
    expect.arrayContaining(['¿Qué querés publicar?', 'Fotos', 'Detalles', 'Precio', 'Publicación']),
  );
  expect(screen.getByRole('group', { name: 'Fotos' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Estado' })).toBeInTheDocument();
  await userEvent.click(intent('Busco'));
  expect(screen.queryByRole('group', { name: 'Estado' })).not.toBeInTheDocument();
  await userEvent.click(intent('Ofrezco tutoría'));
  expect(screen.queryByRole('group', { name: 'Fotos' })).not.toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Materias' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Cómo y cuándo' })).toBeInTheDocument();
  await userEvent.click(intent('Busco tutor'));
  expect(screen.getByRole('group', { name: 'Modalidad' })).toBeInTheDocument();
});

it('loads subjects only after choosing a tutoring intent', async () => {
  const get = vi.mocked(api.get);
  render(<NoticeForm />);
  expect(get).not.toHaveBeenCalledWith('/subjects');

  await userEvent.click(intent('Busco'));
  expect(screen.queryByRole('group', { name: 'Materias' })).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalledWith('/subjects');

  await userEvent.click(intent('Busco tutor'));
  await userEvent.click(await screen.findByRole('button', { name: 'Agregar Álgebra' }));
  expect(screen.getByRole('button', { name: 'Quitar Álgebra' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Agregar Álgebra' })).not.toBeInTheDocument();
  expect(get.mock.calls.map(([path]) => path)).toEqual(['/subjects']);
});

it('retries the required tutoring subject catalog without losing the entered draft', async () => {
  const get = vi
    .spyOn(api, 'get')
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ data: [{ id: 'algebra', name: 'Álgebra', code: 'A1' }] });
  render(<NoticeForm />);
  await userEvent.type(screen.getByLabelText('Título'), 'Tutorías en grupo');
  await userEvent.click(intent('Ofrezco tutoría'));
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las materias.');
  expect(screen.getByRole('searchbox', { name: 'Buscar materia' })).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Descripción'), 'Preparamos el final.');

  await userEvent.click(screen.getByRole('button', { name: 'Volver a cargar materias' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Agregar Álgebra · A1' }));
  expect(screen.getByRole('button', { name: 'Quitar Álgebra' })).toBeInTheDocument();
  expect(screen.getByLabelText('Título')).toHaveValue('Tutorías en grupo');
  expect(screen.getByLabelText('Descripción')).toHaveValue('Preparamos el final.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(get.mock.calls.map(([path]) => path)).toEqual(['/subjects', '/subjects']);
});

it('fills at most five photo slots and frees a slot when a photo is removed', async () => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:photo'), revokeObjectURL: vi.fn() }),
  );
  render(<NoticeForm />);
  const slots = screen.getByRole('group', { name: 'Fotos' });
  const files = Array.from(
    { length: 6 },
    (_, index) => new File(['x'], `foto-${index}.png`, { type: 'image/png' }),
  );

  await userEvent.upload(within(slots).getByLabelText('Agregar fotos'), files);

  expect(within(slots).getAllByRole('img', { name: /^Foto nueva/ })).toHaveLength(5);
  expect(within(slots).getByText('Portada')).toBeInTheDocument();
  expect(within(slots).queryByLabelText(/Agregar/)).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Elegí hasta cinco fotos de 5 MB cada una.');

  await userEvent.click(within(slots).getByRole('button', { name: 'Quitar foto 2' }));
  expect(within(slots).getAllByRole('img', { name: /^Foto nueva/ })).toHaveLength(4);
  expect(within(slots).getByLabelText('Agregar más')).toBeInTheDocument();
});

it('lets an editor replace all five saved photos without marking them for removal', async () => {
  const notice: EditableNotice = {
    id: 'n1',
    title: 'Calculadora científica',
    description: 'Funciona bien.',
    intent: 'SELL',
    category: 'CALCULATORS',
    condition: 'Usada',
    delivery: null,
    modality: null,
    schedule: null,
    price: 1000,
    priceMode: 'FIXED',
    facultyId: 'faculty',
    faculty: { id: 'faculty', shortName: 'FI' },
    authorId: 'author',
    author: { username: 'ana', displayName: 'Ana' },
    subjects: [],
    photos: Array.from({ length: 5 }, (_, position) => ({ id: `photo-${position}`, position })),
    saved: false,
    expiresAt: '2027-01-01T00:00:00.000Z',
    status: 'PUBLISHED',
    availability: 'ACTIVE',
    reviewReason: null,
    contactMethod: 'EMAIL',
    contactValue: 'ana@example.com',
  };
  vi.mocked(api.get).mockResolvedValue({ data: notice });
  render(<NoticeForm id="n1" />);

  const slots = within(await screen.findByRole('group', { name: 'Fotos' }));
  expect(slots.getAllByRole('img', { name: /^Foto \d actual$/ })).toHaveLength(5);
  // The replace action sits below the grid instead of adding a sixth photo slot.
  expect(slots.getAllByRole('listitem')).toHaveLength(5);
  expect(slots.getByLabelText('Cambiar fotos').closest('li')).toBeNull();
  const removeCurrent = screen.getByRole('checkbox', { name: 'Quitar fotos actuales' });
  expect(removeCurrent).not.toBeChecked();
  await userEvent.upload(
    slots.getByLabelText('Cambiar fotos'),
    new File(['x'], 'reemplazo.png', { type: 'image/png' }),
  );

  expect(slots.queryByRole('img', { name: /^Foto \d actual$/ })).not.toBeInTheDocument();
  expect(slots.getByLabelText('Agregar más')).toBeInTheDocument();
  expect(removeCurrent).not.toBeChecked();
});

async function fillTutoring() {
  await userEvent.type(screen.getByLabelText('Título'), 'Clases de Álgebra');
  await userEvent.click(await screen.findByRole('button', { name: 'Agregar Álgebra' }));
  await userEvent.selectOptions(screen.getByLabelText('Facultad'), 'faculty');
  await userEvent.type(screen.getByLabelText('Descripción'), 'Repasamos para el parcial.');
  await userEvent.type(screen.getByLabelText('Dato de contacto'), 'ana@example.com');
  await userEvent.click(screen.getByLabelText('Confirmo que mi aviso cumple las normas.'));
}

it('composes the tutoring schedule text from the day and time blocks', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({
    data: { id: 'n1', status: 'PENDING_REVIEW', reviewReason: null },
  });
  render(<NoticeForm />);
  await userEvent.click(intent('Busco tutor'));
  await fillTutoring();
  await userEvent.click(screen.getByRole('checkbox', { name: 'Mié' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Lun' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Tarde' }));
  await userEvent.type(screen.getByLabelText('Detalle del horario'), 'cerca del parcial');

  await userEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));

  expect(post).toHaveBeenCalledWith(
    '/classifieds',
    expect.objectContaining({
      intent: 'SEEK_TUTORING',
      schedule: 'Lun y Mié · Tarde · cerca del parcial',
      subjectIds: ['algebra'],
    }),
    undefined,
  );
});

it('keeps an existing free-text schedule whole when editing and saves it unchanged', async () => {
  const notice = {
    id: 'n1',
    title: 'Clases de Álgebra',
    description: 'Repasamos para el parcial.',
    intent: 'OFFER_TUTORING',
    category: null,
    condition: null,
    delivery: null,
    modality: 'VIRTUAL',
    schedule: 'Tardes, lunes y miércoles',
    price: null,
    priceMode: null,
    facultyId: 'faculty',
    faculty: { id: 'faculty', shortName: 'FI' },
    authorId: 'author',
    author: { username: 'ana', displayName: 'Ana' },
    subjects: [{ subject: { id: 'algebra', name: 'Álgebra' } }],
    photos: [],
    saved: false,
    expiresAt: '2027-01-01T00:00:00.000Z',
    status: 'PUBLISHED',
    availability: 'ACTIVE',
    reviewReason: null,
    contactMethod: 'EMAIL',
    contactValue: 'ana@example.com',
  };
  vi.spyOn(api, 'get').mockImplementation(async (path: string) =>
    path === '/classifieds/n1/edit' ? { data: notice } : { data: [] },
  );
  const patch = vi.spyOn(api, 'patch').mockResolvedValue({
    data: { ...notice, status: 'PENDING_REVIEW' },
  });
  render(<NoticeForm id="n1" />);

  expect(await screen.findByLabelText('Detalle del horario')).toHaveValue(
    'Tardes, lunes y miércoles',
  );
  expect(intent('Ofrezco tutoría')).toBeDisabled();
  for (const box of within(screen.getByRole('group', { name: 'Días' })).getAllByRole('checkbox'))
    expect(box).not.toBeChecked();
  await userEvent.click(screen.getByLabelText('Confirmo que mi aviso cumple las normas.'));
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

  expect(patch).toHaveBeenCalledWith(
    '/classifieds/n1',
    expect.objectContaining({ schedule: 'Tardes, lunes y miércoles', subjectIds: ['algebra'] }),
    undefined,
  );
});

it('clears an inline error once its field changes and all of them when the intent changes', async () => {
  render(<NoticeForm />);
  await userEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  const title = screen.getByLabelText('Título');
  expect(title).toHaveAccessibleDescription('Ingresá un título.');
  expect(screen.getByLabelText('Precio en pesos')).toHaveAccessibleDescription(
    'Ingresá el precio.',
  );

  await userEvent.type(title, 'Calculadora');
  expect(title).not.toHaveAccessibleDescription('Ingresá un título.');
  expect(screen.getByLabelText('Descripción')).toHaveAccessibleDescription(
    'Ingresá una descripción.',
  );

  await userEvent.click(intent('Ofrezco tutoría'));
  expect(screen.queryByText('Ingresá el precio.')).not.toBeInTheDocument();
  expect(screen.queryByText('Ingresá una descripción.')).not.toBeInTheDocument();
});
