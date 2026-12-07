import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './button';
import { EmptyState, ErrorState, ConnectionNotice } from './state';

afterEach(cleanup);

describe('illustrated shared states', () => {
  it('gives server errors responsive artwork without enlarging permission or preview icons', () => {
    const { container, rerender } = render(<ErrorState />);
    const cat = container.querySelector('img');
    expect(cat).toHaveClass('h-36', 'w-36', 'sm:h-52', 'sm:w-52');
    expect(cat).toHaveAttribute('sizes', '(min-width: 640px) 208px, 144px');
    rerender(<ErrorState kind="permission" />);
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveClass('size-12');
    rerender(<ErrorState kind="preview" />);
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveClass('size-12');
  });
  it('uses a primary action and can show a compact context label', () => {
    render(<EmptyState context="BÚSQUEDA" />);
    expect(screen.getByText('BÚSQUEDA')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar materias' })).toHaveClass('bg-primary');
  });
  it.each([
    ['empty', 'gato-mochila-vacia'],
    ['search', 'gato-idea'],
    ['experiences', 'gato-escribe'],
    ['materials', 'gato-cargando'],
    ['classifieds', 'gato-etiqueta'],
    ['submissions', 'gato-checklist'],
  ] as const)(
    'illustrates %s with its concept cat and a working fallback',
    (illustration, file) => {
      const { container } = render(
        <EmptyState illustration={illustration} description="Probá con otra materia." />,
      );
      expect(container.querySelector('img')?.getAttribute('src')).toContain(file);
      expect(container.querySelector('img')).toHaveAttribute('alt', '');
      expect(screen.getByRole('link', { name: 'Explorar materias' })).toHaveAttribute(
        'href',
        '/universidades',
      );
    },
  );

  it('keeps the supplied retry rather than navigating or resetting the page', async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <ErrorState action={<Button onClick={retry}>Reintentar</Button>} />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toContain('gato-desenchufado');
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cargar esto');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('gives errors without a retry a real destination', () => {
    render(<ErrorState />);
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
  });

  it('renders the in-flow connection notice and preserves its retry', async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<ConnectionNotice onRetry={retry}>Revisá tu conexión.</ConnectionNotice>);
    expect(screen.getByRole('status')).toHaveTextContent('Revisá tu conexión.');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
