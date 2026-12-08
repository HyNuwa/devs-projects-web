import * as React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import Link from 'next/link';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ back: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => mocks }));
vi.mock('@/components/auth/AuthGuard', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('./MaterialCreateForm', () => ({
  MaterialCreateForm: ({
    initialSubjectId,
    onRequestClose,
  }: {
    initialSubjectId?: string;
    onRequestClose: () => void;
  }) => (
    <>
      <input aria-label="Título" defaultValue={initialSubjectId} />
      <button onClick={onRequestClose}>Cancelar</button>
    </>
  ),
}));
import { MaterialUploadDialog } from './MaterialUploadDialog';
import { UploadNavigationProvider } from './UploadNavigationProvider';
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
describe('material upload dialog', () => {
  it('opens an accessible modal on direct load and preserves its subject', async () => {
    render(<MaterialUploadDialog initialSubjectId="subject-id" />);
    expect(screen.getByRole('dialog', { name: 'Subir material' })).toHaveAttribute(
      'aria-modal',
      'true',
    );
    expect(screen.getByLabelText('Título')).toHaveValue('subject-id');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus());
    await userEvent.setup().keyboard('{Escape}');
    expect(mocks.replace).toHaveBeenCalledWith('/universidades');
    expect(mocks.back).not.toHaveBeenCalled();
  });
  it.each(['Cerrar', 'Cancelar'])(
    'closes with %s and returns to the intercepted page',
    async (label) => {
      const user = userEvent.setup();
      function Harness() {
        const [open, setOpen] = React.useState(false);
        return (
          <UploadNavigationProvider>
            <Link
              href="/materiales/nuevo"
              onClick={(event) => {
                event.preventDefault();
                setOpen(true);
              }}
            >
              Subir
            </Link>
            {open && <MaterialUploadDialog intercepted />}
          </UploadNavigationProvider>
        );
      }
      render(<Harness />);
      await user.click(screen.getByRole('link', { name: 'Subir' }));
      await user.click(screen.getByRole('button', { name: label }));
      expect(mocks.back).toHaveBeenCalledOnce();
    },
  );
  it('uses the catalog fallback after a login return without an initiating link', async () => {
    render(<MaterialUploadDialog intercepted fallbackBackground={<p>Catalog background</p>} />);
    expect(screen.getByText('Catalog background')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus());
    await userEvent.setup().keyboard('{Escape}');
    expect(mocks.replace).toHaveBeenCalledWith('/universidades');
  });
  it('traps focus and restores the initiating link after dismissal', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = React.useState(false);
      return (
        <UploadNavigationProvider>
          <Link
            href="/materiales/nuevo"
            onClick={(event) => {
              event.preventDefault();
              setOpen(true);
            }}
          >
            Subir
          </Link>
          {open && <MaterialUploadDialog intercepted />}
        </UploadNavigationProvider>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole('link', { name: 'Subir' });
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Subir material' });
    expect(dialog).toHaveAttribute('data-state', 'open');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus());
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
