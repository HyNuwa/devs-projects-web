import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import NormasPage from './page';

afterEach(cleanup);

describe('/normas', () => {
  it('presents the rules in force with their sections', () => {
    render(<NormasPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: /Entre estudiantes, con cuidado/ }),
    ).toBeInTheDocument();
    for (const section of [
      'Lo principal, en cuatro frases',
      'Materiales',
      'Reseñas y experiencias',
      'Eventos',
      'Clasificados',
      'Convivencia',
      'Si algo no cumple',
      'Sanciones',
      'Apelaciones',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: section })).toBeInTheDocument();
    }
  });

  it('explains immediate publication and the qualified hiding rules', () => {
    render(<NormasPage />);

    expect(screen.getAllByText(/Se publica al instante/).length).toBeGreaterThan(0);
    expect(document.body).toHaveTextContent(/tres reportes/i);
    expect(document.body).toHaveTextContent(/email verificado y más de 7 días de antigüedad/);
  });

  it('does not describe features or processes that do not exist yet', () => {
    render(<NormasPage />);

    expect(document.body).not.toHaveTextContent(/organizador(es)? verificad/i);
  });

  it('explains contact, expiry and the absence of payments for Clasificados', () => {
    render(<NormasPage />);
    const section = screen.getByRole('heading', { name: 'Clasificados' }).parentElement!;
    expect(section).toHaveTextContent(/inicia sesión y elige Contactar/);
    expect(section).toHaveTextContent(/vencen a los 30 días/);
    expect(section).toHaveTextContent(/no cobra ni gestiona pagos/);
  });

  it('explains the eventos rules', () => {
    render(<NormasPage />);

    const section = screen.getByRole('heading', { level: 2, name: 'Eventos' }).parentElement!;
    expect(section).toHaveTextContent(/reales y relacionados con la vida universitaria/);
    expect(section).toHaveTextContent(/publicidad de un negocio/i);
    expect(section).toHaveTextContent(/no toma inscripciones ni cobra/);
    expect(section).toHaveTextContent(/link de quien organiza/);
    expect(section).toHaveTextContent(/Se publica al instante/);
    expect(section).toHaveTextContent(/2 o más eventos retirados/);
    expect(section).toHaveTextContent(/link acortado/);
    expect(section).toHaveTextContent(/mismo título y la misma primera fecha/);
    expect(section).toHaveTextContent(/5 eventos cada 24 horas/);
  });

  it('explains the sanciones and their suggested escalera', () => {
    render(<NormasPage />);

    const section = screen.getByRole('heading', { level: 2, name: 'Sanciones' }).parentElement!;
    expect(section).toHaveTextContent(/Advertencia/);
    expect(section).toHaveTextContent(/Silenciamiento.*7 días/);
    expect(section).toHaveTextContent(/Suspensión/);
    expect(section).toHaveTextContent(/90 días/);
    expect(section).toHaveTextContent(/nunca se aplica sola/i);
  });

  it('explains how to appeal', () => {
    render(<NormasPage />);

    const section = screen.getByRole('heading', { level: 2, name: 'Apelaciones' }).parentElement!;
    expect(section).toHaveTextContent(/una vez/);
    expect(section).toHaveTextContent(/14 días/);
    expect(section).toHaveTextContent(/otra persona/);
    expect(section).toHaveTextContent(/final/);
  });

  it('points authors to Mis envíos', () => {
    render(<NormasPage />);

    expect(screen.getByRole('link', { name: 'Ver mis envíos' })).toHaveAttribute(
      'href',
      '/profile/me#mis-envios',
    );
  });
});
