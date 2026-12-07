import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CommunityFactList, courseReviewFacts, examExperienceFacts } from './facts';

describe('experience fact tiles', () => {
  afterEach(cleanup);

  it('does not repeat the professor or year labels in review tile values', () => {
    const facts = courseReviewFacts({ academicYear: 2026, professorName: 'Prof. A. Gómez' });
    const { container } = render(<CommunityFactList facts={facts} tiles />);
    expect(within(container.querySelector('dl')!).getByText('Prof. A. Gómez').tagName).toBe('DD');
    expect(screen.getByText('2026').tagName).toBe('DD');
    expect(screen.queryByText('Profesor: Prof. A. Gómez')).not.toBeInTheDocument();
    cleanup();
    render(<CommunityFactList facts={facts} />);
    expect(screen.getByText('Profesor: Prof. A. Gómez')).toBeInTheDocument();
    expect(screen.getByText('Cursada 2026')).toBeInTheDocument();
  });

  it('avoids repeated labels in final tiles while retaining zero grades and units', () => {
    const facts = examExperienceFacts({
      year: 2026,
      examinerName: 'Prof. A. Gómez',
      grade: 0,
      prepLeadDays: 21,
      boardSize: 3,
      durationMinutes: 180,
    });
    render(<CommunityFactList facts={facts} tiles />);
    expect(screen.getByText('Prof. A. Gómez').tagName).toBe('DD');
    expect(screen.getByText('0').tagName).toBe('DD');
    expect(screen.getByText('2026').tagName).toBe('DD');
    expect(screen.getByText('3 semanas').tagName).toBe('DD');
    expect(screen.getByText('3 profesores · 3 horas').tagName).toBe('DD');
  });
});
