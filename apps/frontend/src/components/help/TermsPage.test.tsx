import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import TermsPage from '@/app/(site)/ayuda/terminos/page';

afterEach(cleanup);

describe('Términos y privacidad', () => {
  it('labels the copy as a legal draft without promising unsupported features', () => {
    const { container } = render(<TermsPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Términos y privacidad');
    expect(screen.getByText('Borrador en lenguaje simple.')).toBeVisible();
    expect(screen.getByText(/Ley 25.326/)).toBeVisible();
    expect(container).not.toHaveTextContent(
      /descargar una copia|eliminar tu cuenta|12 meses|2 años|escribinos|actualizado el/i,
    );
  });

  it('links to each section from the index and back to existing community rules', () => {
    render(<TermsPage />);
    const index = screen.getByRole('navigation', { name: 'En esta página' });
    for (const [label, id] of [
      ['Términos de uso', 'terminos'],
      ['Qué es DevsProject', 'que-es'],
      ['Lo que publicás', 'tu-contenido'],
      ['Moderación', 'moderacion-t'],
      ['Clasificados y eventos', 'clasificados-t'],
      ['Privacidad', 'privacidad'],
      ['Qué datos guardamos', 'datos'],
      ['Qué es público', 'publico'],
      ['Qué ve moderación', 'moderacion-p'],
    ]) {
      const link = within(index).getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', `#${id}`);
      const target = document.getElementById(id);
      expect(target).toHaveTextContent(label);
    }
    const moderation = screen.getByRole('region', { name: 'Moderación' });
    expect(
      within(moderation).getByRole('link', { name: 'Normas de la comunidad' }),
    ).toHaveAttribute('href', '/normas');
  });
});
