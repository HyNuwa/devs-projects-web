import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useRecordMaterialOpen } from './use-record-material-open';
import { recordMaterialOpen } from '@/lib/study-history-client';

let owner: string | null = null;
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: unknown) => unknown) =>
    select({ user: owner ? { id: owner } : null }),
}));
vi.mock('@/lib/study-history-client', () => ({ recordMaterialOpen: vi.fn() }));
afterEach(cleanup);
beforeEach(() => {
  owner = null;
  vi.clearAllMocks();
  vi.mocked(recordMaterialOpen).mockResolvedValue({ recorded: true });
});

it('tracks only active signed-in opens, not repeated renders, and resets across account/open changes', async () => {
  const { rerender } = renderHook(({ id }) => useRecordMaterialOpen(id), {
    initialProps: { id: 'm1' as string | null },
  });
  expect(recordMaterialOpen).not.toHaveBeenCalled();
  owner = 'owner-a';
  rerender({ id: 'm1' });
  await waitFor(() => expect(recordMaterialOpen).toHaveBeenCalledTimes(1));
  rerender({ id: 'm1' });
  expect(recordMaterialOpen).toHaveBeenCalledTimes(1);
  rerender({ id: null });
  rerender({ id: 'm1' });
  await waitFor(() => expect(recordMaterialOpen).toHaveBeenCalledTimes(2));
  owner = 'owner-b';
  rerender({ id: 'm1' });
  await waitFor(() => expect(recordMaterialOpen).toHaveBeenCalledTimes(3));
  expect(recordMaterialOpen).toHaveBeenLastCalledWith('m1');
});

it('contains background write failures without blocking the reader', async () => {
  owner = 'owner-a';
  vi.mocked(recordMaterialOpen).mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() => {
    useRecordMaterialOpen('m1');
    return 'reading';
  });
  await waitFor(() => expect(recordMaterialOpen).toHaveBeenCalledOnce());
  expect(result.current).toBe('reading');
});
