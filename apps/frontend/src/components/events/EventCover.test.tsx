import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { EventCategory } from '@/types/events';

import { EventCover } from './EventCover';

afterEach(cleanup);

// The canvas `TIPOS_EV`: each tipo's tint (background) and ink (icon).
const TIPOS: [EventCategory, string, string][] = [
  ['COMPETITION', '#FED3DF', '#E01F63'],
  ['WORKSHOP', '#D6E5FB', '#0261FE'],
  ['TALK', '#EDE6FB', '#5B4B8A'],
  ['INSTITUTIONAL', '#E5E8EF', '#4C5B8A'],
  ['STUDENT_CENTER', '#FDE7D0', '#B14C06'],
  ['SPORTS_CULTURE', '#D8F1E8', '#1F8F6B'],
  ['GROUP_TUTORING', '#F0F7C9', '#6E9400'],
];

describe('EventCover', () => {
  it.each(TIPOS)('shows the title on the %s color', (category, tint, ink) => {
    render(<EventCover category={category} title="Semana de la Ingeniería" />);

    const cover = screen.getByRole('img', { name: 'Portada generada: Semana de la Ingeniería' });
    expect(cover).toHaveTextContent('Semana de la Ingeniería');
    expect(cover).toHaveStyle({ backgroundColor: tint });
    expect(cover.querySelector('svg')).toHaveStyle({ color: ink });
  });
});
