import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { getInstitutions } from './study-plans-client';
import { useFacultyOptions } from './use-faculty-options';

vi.mock('./study-plans-client', () => ({ getInstitutions: vi.fn() }));

it('retries a failed request and labels faculties by university', async () => {
  vi.mocked(getInstitutions)
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce([
      {
        id: 'unju',
        name: 'Universidad Nacional de Jujuy',
        shortName: 'UNJu',
        faculties: [{ id: 'fi', name: 'Facultad de Ingeniería', shortName: 'FI', careers: [] }],
      },
    ]);

  const { result, unmount } = renderHook(() => useFacultyOptions());
  expect(result.current).toEqual({
    faculties: [],
    facultyStatus: 'loading',
    retryFaculties: undefined,
  });
  await waitFor(() => expect(result.current.facultyStatus).toBe('failed'));
  expect(result.current.faculties).toEqual([]);
  expect(result.current.retryFaculties).toBeTypeOf('function');

  act(() => result.current.retryFaculties?.());
  await waitFor(() =>
    expect(result.current).toEqual({
      faculties: [{ id: 'fi', label: 'Facultad de Ingeniería · UNJu' }],
      facultyStatus: 'ready',
      retryFaculties: undefined,
    }),
  );
  expect(getInstitutions).toHaveBeenCalledTimes(2);
  unmount();
});
