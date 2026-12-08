import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ pathname: vi.fn() }));

vi.mock('next/navigation', () => ({ usePathname: mocks.pathname }));

import { BottomBar } from './BottomBar';

afterEach(cleanup);

beforeEach(() => {
  mocks.pathname.mockReturnValue('/');
});

const bar = () => screen.getByRole('navigation', { name: 'Secciones' });

describe('BottomBar', () => {
  it('reserves wider columns for long labels and keeps every target at least 44px', () => {
    render(<BottomBar />);
    expect(within(bar()).getByRole('list')).toHaveClass('grid');
    for (const link of within(bar()).getAllByRole('link')) {
      expect(link).toHaveClass('min-h-11', 'min-w-11');
    }
    expect(within(bar()).getByRole('link', { name: 'Experiencias' })).toHaveClass('text-xs');
    expect(within(bar()).getByRole('link', { name: 'Subir material' })).toHaveClass('-mt-[22px]');
  });

  it('lists Inicio · Materias · Subir · Experiencias · Clasificados in order', () => {
    render(<BottomBar />);

    expect(
      within(bar())
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Inicio', '/'],
      ['Materias', '/universidades'],
      ['Subir', '/materiales/nuevo'],
      ['Experiencias', '/experiencias'],
      ['Clasificados', '/clasificados'],
    ]);
  });

  it('labels the upload button for assistive technology', () => {
    render(<BottomBar />);

    expect(within(bar()).getByRole('link', { name: 'Subir material' })).toBeInTheDocument();
  });

  it.each([
    ['/', 'Inicio'],
    ['/materiales/abc', 'Materias'],
    ['/finales', 'Experiencias'],
    ['/materiales/nuevo', 'Subir material'],
    ['/clasificados/a-1', 'Clasificados'],
  ])('marks the current item on %s', (pathname, current) => {
    mocks.pathname.mockReturnValue(pathname);
    render(<BottomBar />);

    const currentLinks = within(bar())
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(currentLinks).toHaveLength(1);
    expect(currentLinks[0]).toHaveAccessibleName(current);
  });

  // openspec frontend/app-shell «Unbuilt destinations are hidden».
  it('keeps Eventos out of the mobile bar', () => {
    render(<BottomBar />);

    expect(within(bar()).queryByRole('link', { name: 'Eventos' })).not.toBeInTheDocument();
  });

  it('marks nothing on the Eventos pages, which the bar does not hold', () => {
    mocks.pathname.mockReturnValue('/eventos/calendario');
    render(<BottomBar />);

    expect(
      within(bar())
        .getAllByRole('link')
        .some((link) => link.hasAttribute('aria-current')),
    ).toBe(false);
  });

  it('marks nothing on routes outside the menu', () => {
    mocks.pathname.mockReturnValue('/buscar');
    render(<BottomBar />);

    expect(
      within(bar())
        .getAllByRole('link')
        .some((link) => link.hasAttribute('aria-current')),
    ).toBe(false);
  });
});
