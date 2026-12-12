import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

vi.mock('@/components/experiences/ExperiencesLanding', () => ({
  ExperiencesLanding: () => <p>Portada de experiencias</p>,
}));

import ExperienciasPage, { metadata } from './page';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/experiencias', () => {
  it('opts into dynamic rendering with connection() before rendering ExperiencesLanding', async () => {
    render(await ExperienciasPage());

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Portada de experiencias')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Experiencias - DevsProject');
  });
});
