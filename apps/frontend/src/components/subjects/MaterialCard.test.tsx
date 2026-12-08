import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MaterialCard, type MaterialCardData } from './subject-hub-parts';

afterEach(cleanup);
const material: MaterialCardData = {
  id: 'm-1',
  title: 'Final de diciembre',
  resourceType: 'FINAL',
  academicYear: 2025,
  fileType: 'pdf',
  helpfulCount: 3,
  subject: { code: 'ALG', name: 'Álgebra' },
};
describe('shared MaterialCard', () => {
  it('preserves the subject-page link and the helpfulness count on FINAL material files', () => {
    render(<MaterialCard material={material} />);
    expect(screen.getByRole('link', { name: 'Ver Final de diciembre' })).toHaveAttribute(
      'href',
      '/materiales/m-1',
    );
    expect(screen.getByText('Me sirvió')).toBeInTheDocument();
    expect(screen.getByText('Ciclo 2025 · PDF')).toBeInTheDocument();
  });
  it('adds linked subject context and a preview action without duplicating the card', async () => {
    const preview = vi.fn();
    render(<MaterialCard material={material} showSubject onPreview={preview} />);
    expect(screen.getByRole('link', { name: 'Álgebra' })).toHaveAttribute('href', '/materias/ALG');
    const action = screen.getByRole('button', { name: 'Ver Final de diciembre' });
    expect(action).toHaveClass('min-h-11');
    expect(action.closest('article')).toHaveClass('grid-rows-subgrid');
    await userEvent.click(action);
    expect(preview).toHaveBeenCalledOnce();
  });
  it('does not fabricate a helpfulness count when it is not provided', () => {
    render(<MaterialCard material={{ ...material, helpfulCount: undefined }} showSubject />);
    expect(screen.queryByText('Me sirvió')).not.toBeInTheDocument();
  });
});
