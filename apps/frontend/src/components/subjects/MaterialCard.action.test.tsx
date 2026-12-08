import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MaterialCard } from './subject-hub-parts';

afterEach(cleanup);
const material = { id: 'm1', title: 'Álgebra', resourceType: 'APUNTE', academicYear: 2026 };

it('preserves the default material link', () => {
  render(<MaterialCard material={material} />);
  expect(screen.getByRole('link', { name: 'Ver Álgebra' })).toHaveAttribute(
    'href',
    '/materiales/m1',
  );
});

it('preserves the existing preview action', async () => {
  const open = vi.fn();
  render(<MaterialCard material={material} onPreview={open} />);
  await userEvent.click(screen.getByRole('button', { name: 'Ver Álgebra' }));
  expect(open).toHaveBeenCalledOnce();
});

it('composes a continuation action without adding a duplicate Ver action', async () => {
  const open = vi.fn();
  render(
    <MaterialCard
      material={material}
      headerAside={<time>Abierto hace 2 h</time>}
      action={<button onClick={open}>Continuar Álgebra</button>}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Continuar Álgebra' }));
  expect(open).toHaveBeenCalledOnce();
  expect(screen.getByText('Abierto hace 2 h')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Ver Álgebra' })).not.toBeInTheDocument();
});
