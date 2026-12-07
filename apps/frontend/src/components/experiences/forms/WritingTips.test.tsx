import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { WritingTips } from './WritingTips';

describe('WritingTips', () => {
  afterEach(cleanup);

  it('gives review-specific advice with the owned decorative cat', () => {
    const { container } = render(<WritingTips kind="review" />);
    expect(screen.getByRole('heading', { name: 'Una buena reseña…' })).toBeInTheDocument();
    expect(screen.getByText('describí cómo son los parciales.')).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', '/assets/gato-escribe.png');
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('gives exam advice without claiming votes or professor scores', () => {
    render(<WritingTips kind="exam" />);
    expect(screen.getByRole('heading', { name: 'Una buena experiencia…' })).toBeInTheDocument();
    expect(screen.getByText('contá qué temas tomaron y en qué formato.')).toBeInTheDocument();
    expect(screen.queryByText(/Me sirvió|puntaje/i)).not.toBeInTheDocument();
  });
});
