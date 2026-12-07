import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import { AuthGuard } from './AuthGuard';

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => navigation }));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/materiales/nuevo?subjectId=sub-1#archivo');
  useAuthStore.setState({ user: null, isLoading: false });
});

describe('AuthGuard contribution continuity', () => {
  it('renders authorized content without redirecting an existing session', () => {
    useAuthStore.setState({
      user: {
        id: 'user-1',
        username: 'estudiante',
        email: 'estudiante@example.test',
        role: 'USER',
        displayName: null,
        bio: null,
        avatarUrl: null,
        emailVerified: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    });
    render(
      <AuthGuard>
        <p>Contenido protegido</p>
      </AuthGuard>,
    );
    expect(screen.getByText('Contenido protegido')).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('keeps the role restriction after authentication', () => {
    useAuthStore.setState({
      user: {
        id: 'user-1',
        username: 'estudiante',
        email: 'estudiante@example.test',
        role: 'USER',
        displayName: null,
        bio: null,
        avatarUrl: null,
        emailVerified: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    });
    render(
      <AuthGuard allowedRoles={['ADMIN']}>
        <p>Contenido protegido</p>
      </AuthGuard>,
    );
    expect(screen.getByText('Acceso denegado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
  it('keeps query and fragment and replaces the inaccessible history entry', async () => {
    render(
      <AuthGuard>
        <p>Contenido protegido</p>
      </AuthGuard>,
    );
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        '/auth/login?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-1%23archivo',
      ),
    );
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument();
  });

  it('does not redirect while the session is loading', () => {
    useAuthStore.setState({ isLoading: true });
    render(
      <AuthGuard>
        <p>Contenido protegido</p>
      </AuthGuard>,
    );
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument();
  });
});
