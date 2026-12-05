import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PageTitle } from './page-title';

afterEach(cleanup);

describe('PageTitle', () => {
  it('renders a two-tone heading that ends in a decorative orange dot', () => {
    render(<PageTitle accent="a los que ya cursaron" lead="Cómo les fue" />);

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveAccessibleName('Cómo les fue a los que ya cursaron');
    expect(screen.getByText('a los que ya cursaron')).toHaveClass('text-link');

    const dot = heading.querySelector('[data-slot="page-title-dot"]');
    expect(dot).toHaveTextContent('.');
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    expect(dot).toHaveClass('text-orange');
  });

  it('can render a single-tone title at another heading level', () => {
    render(<PageTitle as="h2" lead="Moderación" />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Moderación' });
    expect(heading.querySelector('.text-link')).toBeNull();
    expect(heading.querySelector('[data-slot="page-title-dot"]')).not.toBeNull();
  });

  it('can break the accent onto its own line', () => {
    render(<PageTitle accent="en la facu" breakBeforeAccent lead="Lo que pasa" />);

    expect(screen.getByRole('heading').querySelector('br')).not.toBeNull();
  });

  it('keeps a space between lead and accent in the accessible name when breaking', () => {
    render(<PageTitle accent="de estudio" breakBeforeAccent lead="Tu mochila" />);

    expect(screen.getByRole('heading', { name: 'Tu mochila de estudio' })).toBeInTheDocument();
  });
});
