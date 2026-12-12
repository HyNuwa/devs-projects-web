import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectionMock } = vi.hoisted(() => ({
  connectionMock: vi.fn<() => Promise<void>>(),
}));

vi.mock('next/server', () => ({
  connection: connectionMock,
}));

vi.mock('@/components/ranking/RankingPage', () => ({
  RankingPage: () => <p>Rankings</p>,
}));

import Page, { metadata } from './page';

beforeEach(() => {
  connectionMock.mockReset();
  connectionMock.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('/ranking', () => {
  it('opts into dynamic rendering with connection() before rendering RankingPage', async () => {
    render(await Page());

    expect(connectionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Rankings')).toBeInTheDocument();
  });

  it('names the page', () => {
    expect(metadata.title).toBe('Rankings - DevsProject');
  });
});
