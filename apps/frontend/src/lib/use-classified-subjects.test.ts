import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { api } from './api';
import { useClassifiedSubjects } from './use-classified-subjects';

vi.mock('./api', () => ({ api: { get: vi.fn() } }));

it('loads subjects only when enabled, supports retry, and retains a successful result', async () => {
  const subject = { id: 'algebra', name: 'Álgebra', code: null };
  vi.mocked(api.get)
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({ data: [subject] });

  const { result, rerender, unmount } = renderHook(
    ({ enabled }) => useClassifiedSubjects(enabled),
    { initialProps: { enabled: false } },
  );
  expect(api.get).not.toHaveBeenCalled();
  expect(result.current.subjects).toEqual([]);

  rerender({ enabled: true });
  await waitFor(() => expect(result.current.subjectStatus).toBe('failed'));
  expect(result.current.subjects).toEqual([]);
  expect(result.current.retrySubjects).toBeTypeOf('function');

  act(() => result.current.retrySubjects?.());
  await waitFor(() =>
    expect(result.current).toEqual({
      subjects: [subject],
      subjectStatus: 'ready',
      retrySubjects: undefined,
    }),
  );

  rerender({ enabled: false });
  rerender({ enabled: true });
  expect(result.current.subjects).toEqual([subject]);
  expect(vi.mocked(api.get).mock.calls).toEqual([['/subjects'], ['/subjects']]);
  unmount();
});
