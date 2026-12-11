import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

vi.mock('@/components/discovery/MaterialSearchPage', () => ({
  MaterialSearchPage: () => <p>Buscador de materiales</p>,
}));

import SearchPage from './page';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/buscar', () => {
  it('opts into dynamic rendering with connection() before rendering MaterialSearchPage', async () => {
    const element = await SearchPage();
    render(element);

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Buscador de materiales')).toBeInTheDocument();
  });
});
