import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ContinueStudying } from './ContinueStudying';
import { getStudyHistory, type StudyHistoryEntry } from '@/lib/study-history-client';

vi.mock('@/lib/study-history-client', () => ({ getStudyHistory: vi.fn() }));
vi.mock('@/components/discovery/MaterialPreviewDialog', () => ({
  MaterialPreviewDialog: ({
    open,
    onRequestClose,
    focusTargetId,
  }: {
    open: boolean;
    onRequestClose: () => void;
    focusTargetId: string;
  }) =>
    open ? (
      <div role="dialog" aria-label="Vista previa">
        <button
          onClick={() => {
            onRequestClose();
            document.getElementById(focusTargetId)?.focus();
          }}
        >
          Cerrar vista previa
        </button>
      </div>
    ) : null,
}));
const now = new Date('2026-12-08T14:00:00Z').getTime();
const entries: StudyHistoryEntry[] = [1, 2, 3, 4].map((n) => ({
  openedAt: '2026-12-08T12:00:00Z',
  material: {
    id: `m${n}`,
    title: `Material ${n}`,
    resourceType: 'APUNTE',
    academicYear: 2026,
    fileType: 'pdf',
    createdAt: '2026-12-01T12:00:00Z',
    subject: { id: 's1', name: 'Álgebra', code: 'ALG' },
    professor: null,
    helpfulCount: n,
  },
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  vi.mocked(getStudyHistory).mockResolvedValue(entries);
});

it('shows only three real cards, actual opened times and continuation actions', async () => {
  render(<ContinueStudying />);
  expect(await screen.findByText('Material 1')).toBeInTheDocument();
  expect(screen.getByText('Material 3')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Materiales recientes' })).toHaveAttribute(
    'tabindex',
    '0',
  );
  expect(screen.queryByText('Material 4')).not.toBeInTheDocument();
  expect(screen.getAllByText('Abierto hace 2 h')).toHaveLength(3);
  expect(screen.getAllByRole('button', { name: /^Continuar Material/ })).toHaveLength(3);
  expect(screen.queryByRole('link', { name: /^Ver Material/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Continuar Material 1' }));
  expect(screen.getByRole('dialog', { name: 'Vista previa' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar vista previa' }));
  await waitFor(() => expect(getStudyHistory).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continuar Material 1' })).toHaveFocus();
});

it('uses the cat illustration for an actually empty history', async () => {
  vi.mocked(getStudyHistory).mockResolvedValue([]);
  render(<ContinueStudying />);
  expect(await screen.findByText('Todavía no abriste materiales')).toBeInTheDocument();
  expect(document.querySelector('img')).toBeInTheDocument();
});

it('retries a failed history read without inventing an empty list', async () => {
  vi.mocked(getStudyHistory).mockRejectedValueOnce(new Error('offline'));
  render(<ContinueStudying />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'No pudimos cargar Continuar estudiando',
  );
  expect(screen.queryByText('Todavía no abriste materiales')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Continuar estudiando' }));
  expect(await screen.findByText('Material 1')).toBeInTheDocument();
});

it('moves focus to retry when refreshing after a preview close fails', async () => {
  render(<ContinueStudying />);
  await userEvent.click(await screen.findByRole('button', { name: 'Continuar Material 1' }));
  vi.mocked(getStudyHistory).mockRejectedValue(new Error('refresh unavailable'));
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar vista previa' }));
  const retry = await screen.findByRole('button', { name: 'Reintentar Continuar estudiando' });
  expect(retry).toHaveFocus();
  expect(screen.queryByText('Todavía no abriste materiales')).not.toBeInTheDocument();
});
