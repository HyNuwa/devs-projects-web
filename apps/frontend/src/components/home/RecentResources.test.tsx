import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getMaterialDiscovery } from '@/lib/discovery-client';
import { homeMaterial, pageOf } from '@/test/home';

import { RecentResources } from './RecentResources';

vi.mock('@/lib/discovery-client', () => ({ getMaterialDiscovery: vi.fn() }));

afterEach(cleanup);
beforeEach(() => vi.mocked(getMaterialDiscovery).mockReset());

describe('RecentResources (Portada «Recursos recientes»)', () => {
  it('asks for the 4 most recent public resources and shows them as cards', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue(
      pageOf([
        homeMaterial(),
        homeMaterial({ id: 'material-2', title: 'Guía de ejercicios', resourceType: 'APUNTE' }),
      ]),
    );

    render(<RecentResources />);

    const card = (await screen.findAllByRole('article'))[0];
    expect(getMaterialDiscovery).toHaveBeenCalledWith({ limit: 4, sort: 'RECENT' });
    expect(within(card).getByRole('heading', { name: 'Parcial 2 resuelto' })).toBeInTheDocument();
    expect(within(card).getByText('Análisis Matemático I')).toBeInTheDocument();
    expect(within(card).getByText('2025 · Prof. Gómez · PDF')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Le sirvió a 38 personas' })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Ver recurso/ })).toHaveAttribute(
      'href',
      '/buscar?q=Parcial+2+resuelto&subjectId=subject-am1&archivo=material-1',
    );
    expect(screen.getByRole('link', { name: /Ver todos/ })).toHaveAttribute('href', '/buscar');
  });

  it('keeps the community card next to the resources', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue(pageOf([homeMaterial()]));

    render(<RecentResources />);

    const card = await screen.findByRole('complementary', { name: 'Experiencias que inspiran.' });
    expect(within(card).getByRole('link', { name: /Ver experiencias/ })).toHaveAttribute(
      'href',
      '/experiencias',
    );
  });

  it('invites to upload when there are no public resources yet', async () => {
    vi.mocked(getMaterialDiscovery).mockResolvedValue(pageOf([]));

    render(<RecentResources />);

    expect(await screen.findByText(/Todavía no hay recursos públicos/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Subir material/ })).toHaveAttribute(
      'href',
      '/materiales/nuevo',
    );
  });

  it('offers a retry when the resources fail to load', async () => {
    const user = userEvent.setup();
    vi.mocked(getMaterialDiscovery)
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValueOnce(pageOf([homeMaterial()]));

    render(<RecentResources />);
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(
      (await screen.findAllByRole('heading', { name: 'Parcial 2 resuelto' }))[0],
    ).toBeVisible();
    expect(getMaterialDiscovery).toHaveBeenCalledTimes(2);
  });
});
