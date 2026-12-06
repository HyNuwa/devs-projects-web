import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import NotFound from './not-found';

vi.mock('@/components/layout/SiteHeader', () => ({ SiteHeader: () => null }));
vi.mock('@/components/layout/SiteFooter', () => ({ SiteFooter: () => null }));
vi.mock('@/components/layout/BottomBar', () => ({ BottomBar: () => null }));
afterEach(cleanup);

it('offers a map cat, native search and only existing suggested destinations', () => {
  const { container } = render(<NotFound />);
  expect(container.querySelector('img')?.getAttribute('src')).toContain('gato-mapa');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Esta página se fue a rendir y no volvió',
  );
  const form = screen.getByRole('search');
  expect(form).toHaveAttribute('action', '/buscar');
  expect(form).toHaveAttribute('method', 'get');
  expect(form).not.toHaveClass('border-2');
  expect(screen.getByRole('searchbox')).toHaveClass('border-2');
  expect(screen.getByRole('searchbox')).not.toHaveClass('border-b');
  expect(
    screen.getByRole('searchbox', { name: 'Buscar una materia, un parcial o un tema' }),
  ).toHaveAttribute('name', 'q');
  for (const [name, href] of [
    ['Materias', '/universidades'],
    ['Experiencias', '/experiencias'],
    ['Clasificados', '/clasificados'],
    ['Inicio', '/'],
  ]) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
  }
});
