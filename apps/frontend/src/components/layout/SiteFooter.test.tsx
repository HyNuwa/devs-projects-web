import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ segments: vi.fn() }));

vi.mock('next/navigation', () => ({
  useSelectedLayoutSegments: mocks.segments,
  useSearchParams: () => new URLSearchParams(),
}));

import { AccessHeader } from './AccessHeader';
import { SiteFooter } from './SiteFooter';

afterEach(cleanup);

beforeEach(() => {
  mocks.segments.mockReturnValue(['auth', 'login']);
});

describe('SiteFooter', () => {
  it('links only to the primary destinations, upload form and supported help pages', () => {
    render(<SiteFooter />);

    const footer = screen.getByRole('contentinfo');
    const links = within(footer).getAllByRole('link');

    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['DevsProject', '/'],
      ['Inicio', '/'],
      ['Materias', '/universidades'],
      ['Experiencias', '/experiencias'],
      ['Eventos', '/eventos'],
      ['Clasificados', '/clasificados'],
      ['Subir material', '/materiales/nuevo'],
      ['Normas', '/normas'],
      ['Preguntas frecuentes', '/ayuda/preguntas-frecuentes'],
      ['Términos y privacidad', '/ayuda/terminos'],
    ]);
    expect(within(footer).queryByRole('link', { name: /Foro/ })).not.toBeInTheDocument();
  });

  it('keeps the community description and draws the concept wave as decoration', () => {
    render(<SiteFooter />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent('Parciales, apuntes y experiencias de la comunidad');
    const wave = footer.querySelector('[data-slot="footer-wave"]');
    expect(wave).toHaveAttribute('aria-hidden', 'true');
    expect(footer.querySelector('[data-slot="footer-body"]')).toHaveClass(
      'bg-primary',
      'text-primary-foreground',
    );
  });

  it('gives every footer link a 44px target', () => {
    render(<SiteFooter />);

    for (const link of within(screen.getByRole('contentinfo')).getAllByRole('link')) {
      expect(link).toHaveClass('min-h-11');
    }
  });

  it('reserves a readable desktop brand column while allowing navigation to shrink', () => {
    render(<SiteFooter />);

    const nav = screen.getByRole('navigation', { name: 'Explorar DevsProject' });
    expect(nav.parentElement).toHaveClass('lg:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)]');
    expect(within(nav).getByRole('list')).toHaveClass('sm:flex-wrap');
  });

  it('shows the copyright year', () => {
    render(<SiteFooter />);

    expect(screen.getByRole('contentinfo')).toHaveTextContent(`© ${new Date().getFullYear()}`);
  });
});

describe('AccessHeader', () => {
  it('offers account creation on the sign-in screen', () => {
    render(<AccessHeader />);

    expect(screen.getByRole('link', { name: 'DevsProject, inicio' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
      'href',
      '/auth/register',
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('offers sign-in on the registration screen', () => {
    mocks.segments.mockReturnValue(['auth', 'register']);
    render(<AccessHeader />);

    expect(screen.getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/auth/login');
    expect(screen.queryByRole('link', { name: 'Crear cuenta' })).not.toBeInTheDocument();
  });
});
