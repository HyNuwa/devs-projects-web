import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({
  segments: [] as string[],
  searchParams: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  useSelectedLayoutSegments: () => navigation.segments,
  useSearchParams: () => navigation.searchParams,
}));

import { AccessHeader } from './AccessHeader';

afterEach(cleanup);
beforeEach(() => {
  navigation.segments = [];
  navigation.searchParams = new URLSearchParams();
});

describe('AccessHeader contribution continuity', () => {
  it('does not offer account creation inside authenticated onboarding', () => {
    navigation.segments = ['onboarding'];
    render(<AccessHeader />);
    expect(screen.getByRole('link', { name: 'DevsProject, inicio' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Crear cuenta' })).toBeNull();
    expect(screen.queryByText('¿No tenés cuenta?')).toBeNull();
  });
  it.each([
    [
      'login',
      'Crear cuenta',
      '/auth/register?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-2%23archivo',
    ],
    [
      'register',
      'Ingresar',
      '/auth/login?redirect=%2Fmateriales%2Fnuevo%3FsubjectId%3Dsub-2%23archivo',
    ],
  ])('retains the destination in the %s header action', (route, label, href) => {
    navigation.segments = [route];
    navigation.searchParams = new URLSearchParams({
      redirect: '/materiales/nuevo?subjectId=sub-2#archivo',
    });
    render(<AccessHeader />);
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
  });

  it.each([
    ['login', 'Crear cuenta', '/auth/register'],
    ['register', 'Ingresar', '/auth/login'],
  ])('keeps a plain link without a destination on %s', (route, label, href) => {
    navigation.segments = [route];
    render(<AccessHeader />);
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
  });

  it.each(['https://untrusted.example', '/safe/..//untrusted.example'])(
    'falls back to home for an unsafe header destination: %s',
    (redirect) => {
      navigation.searchParams = new URLSearchParams({ redirect });
      render(<AccessHeader />);
      expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
        'href',
        '/auth/register?redirect=%2F',
      );
    },
  );
});
