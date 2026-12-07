import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Progress } from '@/lib/progress-client';
import type { Submission } from '@/lib/submissions-client';
import type { User } from '@/types/auth';
import { getMyProgress } from '@/lib/progress-client';
import { getMySubmissions } from '@/lib/submissions-client';
import { AccountSummary } from './AccountSummary';

vi.mock('@/lib/progress-client', () => ({ getMyProgress: vi.fn() }));
vi.mock('@/lib/submissions-client', () => ({ getMySubmissions: vi.fn() }));
afterEach(cleanup);
const user = { id: '1', username: 'max', displayName: 'Max', avatarUrl: null } as User;

it('shows only real level and submission counts, without public-profile cosmetics', async () => {
  vi.mocked(getMyProgress).mockResolvedValue({ level: 5, levelName: 'Siete vidas' } as Progress);
  vi.mocked(getMySubmissions).mockResolvedValue([
    { status: 'PUBLISHED' },
    { status: 'PENDING_REVIEW' },
  ] as Submission[]);
  const { container } = render(<AccountSummary user={user} />);
  expect(await screen.findByText('Nv. 5 · Siete vidas')).toBeInTheDocument();
  expect(screen.getByText('aportes')).toHaveTextContent('2');
  expect(screen.getByText('en revisión previa')).toHaveTextContent('1');
  expect(container.querySelector('[data-banner], [data-title]')).toBeNull();
});

it('does not invent zero counters when the API fails', async () => {
  vi.mocked(getMyProgress).mockRejectedValue(new Error('offline'));
  vi.mocked(getMySubmissions).mockRejectedValue(new Error('offline'));
  render(<AccountSummary user={user} />);
  expect(await screen.findByText('Resumen no disponible.')).toBeInTheDocument();
  expect(screen.queryByText('aportes')).not.toBeInTheDocument();
});
