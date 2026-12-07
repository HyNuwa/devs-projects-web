import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SubjectTitleText } from './SubjectTitleText';

describe('SubjectTitleText', () => {
  afterEach(cleanup);

  it('keeps the last word with its Roman numeral without changing the accessible name', () => {
    render(
      <h1>
        <SubjectTitleText name="Análisis Matemático II" />
      </h1>,
    );
    expect(screen.getByRole('heading', { name: 'Análisis Matemático II' })).toBeInTheDocument();
    expect(screen.getByText('Matemático II')).toHaveClass('whitespace-nowrap');
  });

  it('does not change a subject without a Roman numeral', () => {
    render(
      <h1>
        <SubjectTitleText name="Física Mecánica" />
      </h1>,
    );
    expect(screen.getByRole('heading', { name: 'Física Mecánica' })).toHaveTextContent(
      'Física Mecánica',
    );
  });
});
