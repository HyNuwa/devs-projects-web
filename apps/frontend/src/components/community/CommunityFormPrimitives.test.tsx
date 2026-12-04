import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ChoiceLabel } from './CommunityFormPrimitives';

afterEach(cleanup);

describe('ChoiceLabel', () => {
  it('rings when the peer radio before it has keyboard focus', () => {
    render(
      <label>
        <input className="peer sr-only" name="shift" type="radio" value="MORNING" />
        <ChoiceLabel checked className="w-full">
          Mañana
        </ChoiceLabel>
      </label>,
    );

    expect(screen.getByText('Mañana')).toHaveClass(
      'peer-focus-visible:ring-[3px]',
      'peer-focus-visible:ring-ring',
      'w-full',
      'bg-primary',
    );
  });

  it('renders unchecked options as rounded white pills, as in the concept', () => {
    render(<ChoiceLabel>Tarde</ChoiceLabel>);

    const option = screen.getByText('Tarde');
    expect(option).toHaveClass('rounded-md', 'bg-card', 'border-foreground', 'min-h-11');
    expect(option).not.toHaveClass('bg-background');
  });
});
