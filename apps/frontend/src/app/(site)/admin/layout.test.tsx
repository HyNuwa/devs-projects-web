import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

import AdminLayout from './layout';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/admin layout', () => {
  it('opts into dynamic rendering with connection() before rendering children', async () => {
    const element = await AdminLayout({ children: <p>Panel de moderación</p> });
    render(element);

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Panel de moderación')).toBeInTheDocument();
  });
});
