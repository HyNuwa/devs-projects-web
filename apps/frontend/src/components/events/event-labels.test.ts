import { describe, expect, it } from 'vitest';

import { eventCategoryStyles } from './event-labels';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('eventCategoryStyles', () => {
  // The tipo pill sets 12px text in the ink on the tint, so it needs WCAG AA (4.5:1).
  it.each(Object.entries(eventCategoryStyles))('%s ink reads on its tint', (_, { ink, tint }) => {
    expect(contrast(ink, tint)).toBeGreaterThanOrEqual(4.5);
  });
});
