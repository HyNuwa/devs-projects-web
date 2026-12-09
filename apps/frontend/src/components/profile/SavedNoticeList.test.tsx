import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SavedNoticeList } from './SavedNoticeList';
import { listNotices, saveNotice, type Notice } from '@/lib/classifieds-client';
vi.mock('@/lib/classifieds-client', async (original) => ({
  ...(await original<typeof import('@/lib/classifieds-client')>()),
  listNotices: vi.fn(),
  saveNotice: vi.fn(),
}));
const notice = { id: 'n1', title: 'Tutoría de Álgebra', intent: 'OFFER_TUTORING' } as Notice;
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(saveNotice).mockResolvedValue({ saved: false });
});
it('continues real saved tutoring offsets and removes a notice without material or collection APIs', async () => {
  vi.mocked(listNotices)
    .mockResolvedValueOnce({ items: [notice], nextOffset: 12 })
    .mockResolvedValueOnce({
      items: [{ ...notice, id: 'n2', title: 'Tutoría de Física' }],
      nextOffset: null,
    })
    .mockResolvedValue({ items: [], nextOffset: null });
  render(
    <>
      <h2 id="saved-title" tabIndex={-1}>
        Guardados
      </h2>
      <SavedNoticeList kind="tutoring" />
    </>,
  );
  expect(await screen.findByRole('link', { name: /Tutoría de Álgebra/ })).toHaveAttribute(
    'href',
    '/clasificados/n1',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Ver más tutorías' }));
  await screen.findByText('Tutoría de Física');
  expect(vi.mocked(listNotices).mock.calls[1][0].get('offset')).toBe('12');
  await userEvent.click(
    screen.getByRole('button', { name: 'Quitar de Guardados: Tutoría de Física' }),
  );
  await waitFor(() => expect(saveNotice).toHaveBeenCalledWith('n2', false));
  expect(await screen.findByText('Todavía no guardaste tutorías')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Guardados' })).toHaveFocus();
  expect(screen.getByRole('link', { name: 'Explorar tutorías' })).toHaveAttribute(
    'href',
    '/clasificados?tab=tutoring',
  );
});
it('keeps failed unsave visible and retries classified reads instead of inventing empty totals', async () => {
  vi.mocked(listNotices)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({
      items: [{ ...notice, title: 'Libro de Álgebra', intent: 'SELL' }],
      nextOffset: null,
    });
  vi.mocked(saveNotice).mockRejectedValue(new Error('offline'));
  render(<SavedNoticeList kind="items" />);
  await userEvent.click(
    await screen.findByRole('button', { name: 'Reintentar Guardados de clasificados' }),
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Quitar de Guardados: Libro de Álgebra' }),
  );
  expect(
    await screen.findByText('No pudimos confirmar que se quitó el aviso. Probá de nuevo.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Libro de Álgebra')).toBeInTheDocument();
  expect(vi.mocked(listNotices).mock.calls[1][0].toString()).toBe('saved=true&tab=items&offset=0');
});

it('clamps an emptied continuation to the first page and still permits the same next offset again', async () => {
  vi.mocked(listNotices)
    .mockResolvedValueOnce({ items: [notice], nextOffset: 12 })
    .mockResolvedValueOnce({ items: [], nextOffset: null })
    .mockResolvedValueOnce({ items: [notice], nextOffset: 12 })
    .mockResolvedValue({
      items: [{ ...notice, id: 'n2', title: 'Second page' }],
      nextOffset: null,
    });
  render(<SavedNoticeList kind="tutoring" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Ver más tutorías' }));
  await waitFor(() => expect(listNotices).toHaveBeenCalledTimes(3));
  expect(screen.queryByRole('button', { name: 'Volver al inicio' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver más tutorías' }));
  expect(await screen.findByText('Second page')).toBeInTheDocument();
  expect(vi.mocked(listNotices).mock.calls[3][0].get('offset')).toBe('12');
});

it('keeps the existing large backend page compact and reveals real rows without skipping any', async () => {
  const items = Array.from({ length: 9 }, (_, i) => ({
    ...notice,
    id: `n${i}`,
    title: `Saved notice ${i}`,
  }));
  vi.mocked(listNotices).mockResolvedValue({ items, nextOffset: null });
  render(<SavedNoticeList kind="items" />);
  await screen.findByText('Saved notice 0');
  expect(screen.queryByText('Saved notice 6')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver más clasificados' }));
  expect(screen.getByText('Saved notice 8')).toBeInTheDocument();
  expect(listNotices).toHaveBeenCalledTimes(1);
});
