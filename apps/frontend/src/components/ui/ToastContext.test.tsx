import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ToastProvider, useToast } from './ToastContext';

afterEach(cleanup);

function Trigger() {
  const { addToast } = useToast();
  return (
    <button onClick={() => addToast('Link copiado', 'success')} type="button">
      Avisar
    </button>
  );
}

describe('ToastProvider', () => {
  it('shows toasts inside a polite live region, so screen readers announce them', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    act(() => screen.getByRole('button', { name: 'Avisar' }).click());

    const message = screen.getByText('Link copiado');
    expect(message.closest('[aria-live="polite"]')).not.toBeNull();
  });
});
