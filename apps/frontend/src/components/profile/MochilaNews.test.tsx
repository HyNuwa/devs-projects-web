import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MochilaNews } from './MochilaNews';
import {
  getMochilaNews,
  recordMochilaVisit,
  MOCHILA_SUBJECTS_CHANGED,
} from '@/lib/mochila-news-client';
vi.mock('@/lib/mochila-news-client', () => ({
  getMochilaNews: vi.fn(),
  recordMochilaVisit: vi.fn(),
  MOCHILA_SUBJECTS_CHANGED: 'private-subjects-changed',
}));
const subject = { id: 's1', code: 'MAT', name: 'Matemática Discreta' };
const item = {
  id: 'm1',
  kind: 'MATERIAL' as const,
  title: 'Parcial de grafos',
  createdAt: '2026-12-08T12:00:00Z',
  subject,
};
const empty = { data: [], meta: { page: 1, limit: 3, total: 0, totalPages: 0 } };
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getMochilaNews).mockResolvedValue(empty);
  vi.mocked(recordMochilaVisit).mockResolvedValue({ items: [], total: 0 });
});
it('shows the real first total without more and records once through StrictMode effect replay', async () => {
  vi.mocked(recordMochilaVisit).mockResolvedValue({
    items: [{ id: 'm1', title: 'Parcial de grafos', subject, count: 2, firstVisit: true }],
    total: 1,
  });
  render(
    <StrictMode>
      <MochilaNews />
    </StrictMode>,
  );
  expect(
    await screen.findByText('Tu «Parcial de grafos» le sirvió a 2 personas'),
  ).toBeInTheDocument();
  expect(screen.getByText('Total actual.')).toBeInTheDocument();
  expect(screen.queryByText(/personas más/)).not.toBeInTheDocument();
  expect(recordMochilaVisit).toHaveBeenCalledTimes(1);
});
it('shows positive net impact only, with singular copy and no voter fields', async () => {
  vi.mocked(recordMochilaVisit).mockResolvedValue({
    items: [
      { id: 'm1', title: 'Parcial de grafos', subject, count: 1, firstVisit: false },
      { id: 'zero', title: 'Zero', subject, count: 0, firstVisit: false },
      { id: 'lower', title: 'Lower', subject, count: -1, firstVisit: false },
    ],
    total: 1,
  });
  render(<MochilaNews />);
  expect(
    await screen.findByText('Tu «Parcial de grafos» le sirvió a 1 persona más'),
  ).toBeInTheDocument();
  expect(screen.queryByText(/«Zero»|«Lower»/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Tu «Parcial/ })).toHaveAttribute(
    'href',
    '/buscar?archivo=m1',
  );
});
it('renders all three content kinds with actual subjects, safe links and stable paging without another snapshot', async () => {
  vi.mocked(getMochilaNews)
    .mockResolvedValueOnce({
      data: [
        item,
        { ...item, id: 'r1', kind: 'COURSE_REVIEW', title: 'Reseña de cursada' },
        { ...item, id: 'e1', kind: 'EXAM_EXPERIENCE', title: 'Experiencia de final' },
      ],
      meta: { page: 1, limit: 3, total: 4, totalPages: 2 },
    })
    .mockResolvedValueOnce({
      data: [{ ...item, id: 'm2', title: 'Otro material' }],
      meta: { page: 2, limit: 3, total: 4, totalPages: 2 },
    });
  render(<MochilaNews />);
  expect(await screen.findByRole('link', { name: /Parcial de grafos/ })).toHaveAttribute(
    'href',
    '/buscar?archivo=m1',
  );
  expect(screen.getByRole('link', { name: /Reseña de cursada/ })).toHaveAttribute(
    'href',
    '/resenas/r1',
  );
  expect(screen.getByRole('link', { name: /Experiencia de final/ })).toHaveAttribute(
    'href',
    '/finales/e1',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(await screen.findByText('Otro material')).toBeInTheDocument();
  expect(getMochilaNews).toHaveBeenLastCalledWith(2);
  expect(recordMochilaVisit).toHaveBeenCalledTimes(1);
});
it('retries news separately and refreshes after an unfollow without consuming impact again', async () => {
  vi.mocked(getMochilaNews)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({
      ...empty,
      data: [item],
      meta: { page: 1, limit: 3, total: 1, totalPages: 1 },
    })
    .mockResolvedValue(empty);
  render(<MochilaNews />);
  expect(
    await screen.findByText('No pudimos cargar Novedades de tus materias.'),
  ).toBeInTheDocument();
  expect(screen.queryByText('Estás al día')).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Reintentar Novedades de tus materias' }),
  );
  await screen.findByText('Parcial de grafos');
  act(() => window.dispatchEvent(new Event(MOCHILA_SUBJECTS_CHANGED)));
  expect(await screen.findByText('Estás al día')).toBeInTheDocument();
  expect(recordMochilaVisit).toHaveBeenCalledTimes(1);
});
it('keeps a failed snapshot distinct from zero and retries it without reloading the news', async () => {
  vi.mocked(recordMochilaVisit)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ items: [], total: 0 });
  render(<MochilaNews />);
  expect(await screen.findByText('No pudimos cargar Impacto de tus aportes.')).toBeInTheDocument();
  expect(screen.queryByText('Estás al día')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Impacto de tus aportes' }));
  expect(await screen.findByText('Estás al día')).toBeInTheDocument();
  expect(getMochilaNews).toHaveBeenCalledTimes(1);
  expect(recordMochilaVisit).toHaveBeenCalledTimes(2);
});
it('returns to the first news page after an unfollow shrinks the feed without consuming impact again', async () => {
  vi.mocked(getMochilaNews).mockImplementation(async (page = 1) => ({
    data: [page === 1 ? item : { ...item, id: 'm2', title: 'Otra materia' }],
    meta: { page, limit: 3, total: 4, totalPages: 2 },
  }));
  render(<MochilaNews />);
  await screen.findByText('Parcial de grafos');
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('Otra materia');

  vi.mocked(getMochilaNews).mockImplementation(async (page = 1) => ({
    data: page === 1 ? [item] : [],
    meta: { page, limit: 3, total: 3, totalPages: 1 },
  }));
  act(() => window.dispatchEvent(new Event(MOCHILA_SUBJECTS_CHANGED)));

  expect(await screen.findByText('Parcial de grafos')).toBeInTheDocument();
  expect(getMochilaNews).toHaveBeenLastCalledWith(1);
  expect(
    screen.queryByText('No hay publicaciones nuevas de tus materias seguidas.'),
  ).not.toBeInTheDocument();
  expect(recordMochilaVisit).toHaveBeenCalledTimes(1);
});
it('uses the shared illustrated empty state and never invents activity', async () => {
  render(<MochilaNews />);
  expect(await screen.findByText('Estás al día')).toBeInTheDocument();
  expect(document.querySelector('img')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Explorar materias' })).toHaveAttribute(
    'href',
    '/universidades',
  );
  await waitFor(() => expect(recordMochilaVisit).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('Tu aporte ayuda')).not.toBeInTheDocument();
});

it('uses singular copy for one additional contribution beyond the real three-item summary', async () => {
  vi.mocked(recordMochilaVisit).mockResolvedValue({
    items: [1, 2, 3].map((i) => ({
      id: `m${i}`,
      title: `Aporte ${i}`,
      subject,
      count: 1,
      firstVisit: false,
    })),
    total: 4,
  });
  render(<MochilaNews />);
  expect(await screen.findByText('1 aporte adicional con actividad.')).toBeInTheDocument();
});
