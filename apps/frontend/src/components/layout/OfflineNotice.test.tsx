import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OfflineNotice } from './OfflineNotice';
vi.mock('next/navigation', () => ({ usePathname: () => '/auth/login' }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('announces offline status, reserves space and never clears an entered value', () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const { container } = render(
    <>
      <input aria-label="Tu texto" defaultValue="Mi experiencia" />
      <OfflineNotice />
    </>,
  );
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  online.mockReturnValue(false);
  act(() => window.dispatchEvent(new Event('offline')));
  expect(screen.getByRole('status')).toHaveTextContent('Sin conexión.');
  expect(container.querySelector('[data-slot="offline-notice"]')).not.toHaveClass('fixed');
  expect(container.querySelector('[data-slot="offline-notice"]')).toHaveStyle({
    paddingBottom: '12px',
  });
  expect(screen.getByLabelText('Tu texto')).toHaveValue('Mi experiencia');
  online.mockReturnValue(true);
  act(() => window.dispatchEvent(new Event('online')));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Tu texto')).toHaveValue('Mi experiencia');
});
