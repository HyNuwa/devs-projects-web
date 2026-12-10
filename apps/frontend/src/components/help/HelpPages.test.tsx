import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import NormasPage from '@/app/(site)/normas/page';
import PuntosPage from '@/app/(site)/puntos/page';
import { FAQ } from './FAQ';
import { RPG_LEVELS } from '../../../../backend/src/modules/ranking/rpg-levels';

afterEach(cleanup);

describe('public help', () => {
  it('preserves every rules section and provides working index anchors', () => {
    render(<NormasPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Entre estudiantes, con cuidado',
    );
    const index = screen.getByRole('navigation', { name: 'En esta página' });
    for (const title of [
      'Lo principal',
      'Materiales',
      'Reseñas y experiencias',
      'Eventos',
      'Clasificados',
      'Convivencia',
      'Si algo no cumple',
      'Sanciones',
      'Apelaciones',
    ]) {
      const link = within(index).getByRole('link', { name: title });
      expect(document.querySelector(link.getAttribute('href')!)).not.toBeNull();
    }
    expect(screen.getByText(/Solo cuentan los reportes/)).toBeInTheDocument();
    expect(screen.getByText(/nunca quien decidió/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Sí' })).toHaveLength(3);
    expect(screen.getAllByRole('heading', { name: 'No' })).toHaveLength(3);
  });

  it('shows current earnings and level unlocks without a table', () => {
    render(<PuntosPage />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const earnings = screen.getByRole('list', { name: 'Qué suma' });
    expect(within(earnings).getAllByRole('listitem')).toHaveLength(9);
    expect(earnings).toHaveTextContent('Evento publicado');
    expect(earnings).toHaveTextContent('20 personas');
    const levels = screen.getByRole('list', { name: 'Niveles' });
    expect(within(levels).getAllByRole('listitem')).toHaveLength(10);
    within(levels)
      .getAllByRole('listitem')
      .forEach((card, index) => {
        const rule = RPG_LEVELS[index];
        expect(card).toHaveTextContent(`Nv. ${rule.level}`);
        expect(card).toHaveTextContent(rule.name);
        expect(card).toHaveTextContent(`${new Intl.NumberFormat('es-AR').format(rule.points)} pts`);
      });
    expect(levels).toHaveTextContent('Marco de avatar');
    expect(levels).toHaveTextContent('Gato animado');
    expect(screen.getByText(/nivel máximo alcanzado/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'tu perfil' })).toHaveAttribute(
      'href',
      '/mi-espacio/configuracion#perfil-publico',
    );
  });

  it('filters real questions and answers by case and accents and recovers from no results', async () => {
    const user = userEvent.setup();
    render(<FAQ />);
    const search = screen.getByRole('searchbox', { name: 'Buscá tu pregunta' });
    expect(screen.getByText('¿Necesito cuenta para ver materiales?')).toBeInTheDocument();
    await user.type(search, 'ANONIMA');
    expect(screen.getByText('¿Quién ve que una reseña anónima es mía?')).toBeInTheDocument();
    expect(screen.queryByText('¿Necesito cuenta para ver materiales?')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/pregunta/);
    await user.clear(search);
    await user.type(search, 'zzzzzzzz');
    expect(screen.getByText('No encontramos esa pregunta')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver todas las preguntas' }));
    expect(search).toHaveValue('');
    expect(screen.getByText('¿Necesito cuenta para ver materiales?')).toBeInTheDocument();
    await user.type(search, 'académica');
    expect(screen.getByText('¿Cuándo se ve lo que subo?')).toBeInTheDocument();
  });

  it('keeps privacy and unsupported features out of the FAQ', () => {
    const { container } = render(<FAQ />);
    expect(container).toHaveTextContent('No se muestran las identidades');
    expect(container).toHaveTextContent('no garantiza su corrección académica');
    expect(container).not.toHaveTextContent(
      /ingresar con Google|ver quién se interesó|calificar.*tutor|planes de pago|foro/i,
    );
    expect(container.querySelectorAll('details').length).toBeGreaterThan(8);
  });

  it('links to Términos y privacidad from the FAQ related help', () => {
    render(<FAQ />);
    const related = screen.getByRole('navigation', { name: 'También te puede servir' });
    expect(within(related).getByRole('link', { name: 'Términos y privacidad' })).toHaveAttribute(
      'href',
      '/ayuda/terminos',
    );
  });
});
