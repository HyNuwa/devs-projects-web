import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { organizers, type Organizer } from '@/lib/organizers-client';

import { OrganizerPanel } from './OrganizerPanel';

const account = vi.hoisted(() => ({ id: 'staff', role: 'ADMIN' }));
const faculty = vi.hoisted(() => ({ id: undefined as string | undefined }));

vi.mock('@/stores/authStore', () => ({
  useAuthStore: (select: (state: unknown) => unknown) =>
    select({ user: account, isLoading: false }),
}));
vi.mock('@/components/moderation/ModerationHeader', () => ({ ModerationHeader: () => null }));
vi.mock('@/components/moderation/useModerationFaculty', () => ({
  useModerationFaculty: () => faculty.id,
}));
vi.mock('@/lib/organizers-client', () => ({
  organizers: { staff: vi.fn(), decide: vi.fn() },
}));

const pending: Organizer = {
  id: 'club',
  name: 'Club de Git',
  facultyId: 'fi',
  contact: 'club@example.test',
  status: 'PENDING',
  reason: null,
  members: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  account.role = 'ADMIN';
  faculty.id = undefined;
});
afterEach(cleanup);

describe('Organizaciones en moderación', () => {
  it('reloads staff organizers when the moderation faculty changes', async () => {
    vi.mocked(organizers.staff).mockResolvedValue([]);
    const view = render(<OrganizerPanel staff />);
    await waitFor(() => expect(organizers.staff).toHaveBeenCalledTimes(1));
    faculty.id = 'fi';
    view.rerender(<OrganizerPanel staff />);
    await waitFor(() => expect(organizers.staff).toHaveBeenLastCalledWith('fi'));
  });

  it('requires a reason to approve and shows the refreshed state', async () => {
    vi.mocked(organizers.staff)
      .mockResolvedValueOnce([pending])
      .mockResolvedValue([{ ...pending, status: 'VERIFIED' }]);
    const user = userEvent.setup();
    render(<OrganizerPanel staff />);
    const approve = await screen.findByRole('button', { name: 'Aprobar' });
    await user.click(approve);
    expect(organizers.decide).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Contacto confirmado');
    await user.click(approve);
    await waitFor(() =>
      expect(organizers.decide).toHaveBeenCalledWith('club', 'approve', 'Contacto confirmado'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Club de Git · Verificada' }),
    ).toBeInTheDocument();
  });

  it('does not offer verification controls or a private contact to a scoped moderator', async () => {
    account.role = 'MODERATOR';
    vi.mocked(organizers.staff).mockResolvedValue([
      {
        ...pending,
        contact: undefined,
        status: 'VERIFIED',
        members: [{ user: { id: 'member', username: 'ana' } }],
      },
    ]);
    render(<OrganizerPanel staff />);
    expect(await screen.findByRole('button', { name: 'Quitar miembro' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Aprobar|Rechazar|Retirar verificación/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Contacto oficial/)).not.toBeInTheDocument();
  });
});
