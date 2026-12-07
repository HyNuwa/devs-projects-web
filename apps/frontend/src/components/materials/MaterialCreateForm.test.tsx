import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/use-faculty-options', () => ({
  useFacultyOptions: () => ({
    faculties: [
      { id: 'fac-1', label: 'Ingeniería · UNJu' },
      { id: 'fac-2', label: 'Ciencias · Otra' },
    ],
    facultyStatus: 'ready',
  }),
}));
vi.mock('@/lib/api', () => ({ api: { get: mocks.get, post: mocks.post } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { ToastProvider } from '@/components/ui';

import { useUbicacionStore } from '@/stores/ubicacionStore';
import { MaterialCreateForm } from './MaterialCreateForm';

afterEach(cleanup);

beforeEach(() => {
  useUbicacionStore.setState({ ubicacion: null });
  mocks.get.mockReset();
  mocks.post.mockReset();
  mocks.get.mockResolvedValue({ data: [{ id: 'sub-1', name: 'Álgebra Lineal', code: 'AL-01' }] });
});

async function fillAndSubmit() {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <MaterialCreateForm />
    </ToastProvider>,
  );

  await user.upload(
    screen.getByLabelText(/Arrastrá tu archivo/),
    new File(['%PDF'], 'parcial.pdf', { type: 'application/pdf' }),
  );
  await user.type(screen.getByLabelText('Título'), 'Parcial 1 resuelto');
  await screen.findByRole('radio', { name: 'Álgebra Lineal' });
  await user.click(screen.getByRole('radio', { name: 'Álgebra Lineal' }));
  await user.click(screen.getByRole('radio', { name: 'Parcial' }));
  await user.click(screen.getByRole('button', { name: 'Publicar material' }));
}

describe('MaterialCreateForm', () => {
  it('uses a single title requirement label and a typed file icon', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    expect(screen.getByLabelText('Título')).toBeInTheDocument();
    expect(screen.queryByLabelText('Título *')).not.toBeInTheDocument();
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['pdf'], 'notes.pdf', { type: 'application/pdf' }),
    );
    await user.click(screen.getByRole('radio', { name: 'Parcial' }));
    expect(document.querySelector('[data-slot="upload-file-icon"]')).toHaveClass('bg-pastel-pink');
    expect(document.querySelector('[data-slot="upload-file-icon"] svg')).toHaveClass(
      'text-destructive-ink',
    );
  });
  it('keeps the subject chooser open until explicitly closed so keyboard selection retains focus', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    await user.click(await screen.findByRole('radio', { name: 'Álgebra Lineal' }));
    expect(screen.getByRole('button', { name: 'Listo' })).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(screen.getByRole('button', { name: 'Cambiar' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
  it('shows the short flow before choosing a file, with accessible pastel type choices', async () => {
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    expect(screen.getByRole('heading', { name: /Subir material/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Parcial' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscá la materia' })).toBeInTheDocument();
    expect(screen.queryByText('AÑADE AL BAÚL')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar material' })).toBeInTheDocument();
  });
  it('shows and submits the same linked subject when the file is chosen before subjects arrive', async () => {
    let resolveSubjects!: (value: { data: { id: string; name: string; code: string }[] }) => void;
    mocks.get.mockReturnValue(
      new Promise((resolve) => {
        resolveSubjects = resolve;
      }),
    );
    mocks.post.mockResolvedValue({
      data: { material: { id: 'mat-9' }, outcome: 'PUBLISHED', reason: null },
    });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="sub-2" />
      </ToastProvider>,
    );
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['%PDF'], 'parcial.pdf', { type: 'application/pdf' }),
    );
    resolveSubjects({
      data: [
        { id: 'sub-1', name: 'Álgebra Lineal', code: 'AL-01' },
        { id: 'sub-2', name: 'Análisis Matemático', code: 'AM-01' },
      ],
    });
    await screen.findByRole('radio', { name: 'Análisis Matemático' });
    expect(screen.getByRole('radio', { name: 'Análisis Matemático' })).toBeChecked();
    await user.type(screen.getByLabelText('Título'), 'Parcial de análisis');
    await user.click(screen.getByRole('radio', { name: 'Parcial' }));
    await user.click(screen.getByRole('button', { name: 'Publicar material' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalled());
    expect((mocks.post.mock.calls[0][1] as FormData).get('subjectId')).toBe('sub-2');
  });
  it('submits the contextual subject without asking for it again', async () => {
    mocks.post.mockResolvedValue({
      data: { material: { id: 'mat-9' }, outcome: 'PUBLISHED', reason: null },
    });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="sub-1" />
      </ToastProvider>,
    );
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['%PDF'], 'parcial.pdf', { type: 'application/pdf' }),
    );
    await user.type(screen.getByLabelText('Título'), 'Parcial de álgebra');
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Álgebra Lineal' })).toBeChecked(),
    );
    await user.click(screen.getByRole('radio', { name: 'Parcial' }));
    await user.click(screen.getByRole('button', { name: 'Publicar material' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalled());
    expect((mocks.post.mock.calls[0][1] as FormData).get('subjectId')).toBe('sub-1');
  });
  it('selects a known initial subject once options load and leaves it editable', async () => {
    mocks.get.mockResolvedValue({
      data: [
        { id: 'sub-1', name: 'Álgebra Lineal', code: 'AL-01' },
        { id: 'sub-2', name: 'Análisis Matemático', code: 'AM-01' },
      ],
    });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="sub-1" />
      </ToastProvider>,
    );
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['%PDF'], 'parcial.pdf', { type: 'application/pdf' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Álgebra Lineal' })).toBeChecked(),
    );
    await user.click(screen.getByRole('radio', { name: 'Análisis Matemático' }));
    expect(screen.getByRole('radio', { name: 'Análisis Matemático' })).toBeChecked();
  });

  it('does not select a subject absent from the loaded options', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="unknown" />
      </ToastProvider>,
    );
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['%PDF'], 'parcial.pdf', { type: 'application/pdf' }),
    );
    await screen.findByRole('radio', { name: 'Álgebra Lineal' });
    expect(screen.getByRole('radio', { name: 'Álgebra Lineal' })).not.toBeChecked();
  });
  it('says contributions are published immediately and links to the rules', () => {
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );

    expect(screen.getByText(/Se publica al instante/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Normas de la comunidad' })).toHaveAttribute(
      'href',
      '/normas',
    );
  });

  it('sends the resource type and confirms a published material with a link to it', async () => {
    mocks.post.mockResolvedValue({
      data: { material: { id: 'mat-9' }, outcome: 'PUBLISHED', reason: null },
    });

    await fillAndSubmit();

    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    const body = mocks.post.mock.calls[0][1] as FormData;
    expect(body.get('resourceType')).toBe('PARCIAL');
    expect(body.getAll('file')).toHaveLength(1);
    expect(body.has('academicYear')).toBe(false);
    expect(body.has('professorId')).toBe(false);
    expect(body.has('shift')).toBe(false);
    expect(await screen.findByRole('heading', { name: '¡Ya está publicado!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver el material' })).toHaveAttribute(
      'href',
      '/materiales/mat-9',
    );
  });

  it('filters real subjects by an accent-insensitive name and shows no matches honestly', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    await screen.findByRole('radio', { name: 'Álgebra Lineal' });
    await user.type(screen.getByRole('searchbox'), 'algebra');
    expect(screen.getByRole('radio', { name: 'Álgebra Lineal' })).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'no such subject');
    expect(screen.getByRole('status')).toHaveTextContent('No encontramos esa materia');
    expect(screen.queryByRole('radio', { name: 'Álgebra Lineal' })).not.toBeInTheDocument();
  });

  it('retries failed subject loading and distinguishes an empty catalog', async () => {
    let attempts = 0;
    mocks.get.mockImplementation((url: string) =>
      url !== '/subjects' || ++attempts > 1
        ? Promise.resolve({ data: [] })
        : Promise.reject(new Error('offline')),
    );
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar las materias',
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Todavía no hay materias disponibles',
    );
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('keeps fields visible after an invalid file and allows removing and choosing the same file again', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    const input = screen.getByLabelText(/Arrastrá tu archivo/);
    await user.upload(input, new File(['bad'], 'image.heic'));
    expect(screen.getByRole('alert')).toHaveTextContent('Tipo de archivo no permitido');
    expect(screen.getByLabelText('Título')).toBeInTheDocument();
    const file = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
    await user.upload(input, file);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar archivo' }));
    expect(screen.queryByText('notes.pdf')).not.toBeInTheDocument();
    await user.upload(input, file);
    expect(screen.getByText('notes.pdf')).toBeInTheDocument();
    expect(input).not.toHaveAttribute('multiple');
  });

  it('rejects files larger than 25 MiB and accepts a single dropped file at the limit', async () => {
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    const dropzone = screen.getByText('Arrastrá tu archivo acá').parentElement!.parentElement!;
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Mi apunte' } });
    const file = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 25 * 1024 * 1024 + 1, configurable: true });
    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });
    expect(screen.getByRole('alert')).toHaveTextContent('25MB');
    expect(screen.getByRole('alert')).toHaveTextContent('notes.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Quitar archivo rechazado' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('Mi apunte');
    Object.defineProperty(file, 'size', { value: 25 * 1024 * 1024 });
    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('notes.pdf')).toBeInTheDocument();
  });

  it('validates all required fields before posting', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Publicar material' }));
    expect(await screen.findByText('Selecciona una materia')).toBeInTheDocument();
    expect(screen.getByText('Elegí el tipo de recurso')).toBeInTheDocument();
    expect(screen.getByText('El título debe tener al menos 3 caracteres')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Selecciona un archivo para subir');
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('sends supported optional academic context and clears the old professor on subject change', async () => {
    mocks.get.mockImplementation((url: string) =>
      Promise.resolve({
        data:
          url === '/subjects'
            ? [
                { id: 'sub-1', name: 'Álgebra Lineal', code: 'AL-01' },
                { id: 'sub-2', name: 'Análisis Matemático', code: 'AM-01' },
              ]
            : {
                id: url.endsWith('AL-01') ? 'sub-1' : 'sub-2',
                professors: [{ professor: { id: 'prof-1', name: 'Professor One' } }],
              },
      }),
    );
    mocks.post.mockResolvedValue({
      data: { material: { id: 'mat-9' }, outcome: 'PUBLISHED', reason: null },
    });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="sub-1" />
      </ToastProvider>,
    );
    await screen.findByRole('option', { name: 'Professor One' });
    await user.selectOptions(screen.getByLabelText(/Profesor/), 'prof-1');
    await user.click(screen.getByRole('radio', { name: 'Análisis Matemático' }));
    expect(screen.getByLabelText(/Profesor/)).toHaveValue('');
    await screen.findByRole('option', { name: 'Professor One' });
    await user.selectOptions(screen.getByLabelText(/Profesor/), 'prof-1');
    await user.type(screen.getByLabelText(/Ciclo lectivo/), '2025');
    await user.selectOptions(screen.getByLabelText(/Turno/), 'TARDE');
    await user.type(screen.getByLabelText(/Descripción/), 'Exercises and solutions');
    await user.type(screen.getByLabelText('Título'), 'Parcial 1');
    await user.click(screen.getByRole('radio', { name: 'Parcial' }));
    await user.upload(
      screen.getByLabelText(/Arrastrá tu archivo/),
      new File(['pdf'], 'notes.pdf', { type: 'application/pdf' }),
    );
    await user.click(screen.getByRole('button', { name: 'Publicar material' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledOnce());
    const body = mocks.post.mock.calls[0][1] as FormData;
    expect(body.get('subjectId')).toBe('sub-2');
    expect(body.get('academicYear')).toBe('2025');
    expect(body.get('professorId')).toBe('prof-1');
    expect(body.get('shift')).toBe('TARDE');
    expect(body.get('description')).toBe('Exercises and solutions');
  });

  it('explains why a material waits for revisión previa', async () => {
    mocks.post.mockResolvedValue({
      data: { material: { id: 'mat-9' }, outcome: 'PENDING_REVIEW', reason: 'NEW_ACCOUNT' },
    });

    await fillAndSubmit();

    expect(await screen.findByRole('heading', { name: 'En revisión previa' })).toBeInTheDocument();
    expect(screen.getByText(/Tu cuenta es nueva/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver mis envíos' })).toHaveAttribute(
      'href',
      '/profile/me#mis-envios',
    );
  });

  it('points to the existing material when the file is a duplicate', async () => {
    mocks.post.mockRejectedValue({
      response: {
        status: 409,
        data: {
          code: 'DUPLICATE_MATERIAL',
          visible: true,
          materialId: 'mat-3',
          message: 'Duplicado',
        },
      },
    });

    await fillAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Este archivo ya está publicado');
    expect(screen.getByRole('link', { name: 'Ver el que ya está' })).toHaveAttribute(
      'href',
      '/materiales/mat-3',
    );
  });

  it('says a duplicate is already under review without linking to it', async () => {
    mocks.post.mockRejectedValue({
      response: {
        status: 409,
        data: { code: 'DUPLICATE_MATERIAL', visible: false, message: 'Duplicado' },
      },
    });

    await fillAndSubmit();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Este archivo ya se subió a esta materia y está en revisión');
    expect(alert).not.toHaveTextContent('publicado');
    expect(screen.queryByRole('link', { name: 'Ver el que ya está' })).not.toBeInTheDocument();
  });

  it('explains the daily upload limit and when it can upload again', async () => {
    mocks.post.mockRejectedValue({
      response: {
        status: 429,
        data: { code: 'UPLOAD_LIMIT', retryAt: '2026-09-30T12:00:00.000Z' },
      },
    });

    await fillAndSubmit();

    const retry = new Intl.DateTimeFormat('es-AR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date('2026-09-30T12:00:00.000Z'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('10 materiales por día');
    expect(alert).toHaveTextContent(`Podés volver a subir desde el ${retry}`);
  });
});

describe('upload destination', () => {
  it('reloads real subjects on faculty change and clears the previous selection', async () => {
    const user = userEvent.setup();
    useUbicacionStore.setState({
      ubicacion: {
        facultyId: 'fac-2',
        universityId: 'uni-2',
        universityShortName: 'Otra',
        facultyShortName: 'Ciencias',
      },
    });
    mocks.get.mockImplementation(async (url, config) => {
      if (url === '/subjects')
        return {
          data:
            config?.params?.facultyId === 'fac-2'
              ? [{ id: 'sub-2', code: '02', name: 'Física', description: null }]
              : [{ id: 'sub-1', code: '01', name: 'Álgebra', description: null }],
        };
      if (url === '/subjects/01')
        return {
          data: {
            id: 'sub-1',
            faculty: { id: 'fac-1', name: 'Ingeniería', university: { shortName: 'UNJu' } },
            studyPlans: [],
            professors: [],
          },
        };
      return { data: [] };
    });
    render(
      <ToastProvider>
        <MaterialCreateForm initialSubjectId="sub-1" />
      </ToastProvider>,
    );
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Álgebra' })).toBeChecked());
    expect(await screen.findByText('UNJu · Ingeniería')).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Universidad y facultad' }),
      'fac-2',
    );
    expect(await screen.findByRole('radio', { name: 'Física' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Álgebra' })).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/subjects', { params: { facultyId: 'fac-2' } });
    expect(screen.queryByText('UNJu · Ingeniería')).not.toBeInTheDocument();
  });
});
