import { describe, expect, it } from 'vitest';

import type { Role } from '@/types/auth';

import {
  accountMenuItems,
  avatarSrc,
  defaultAvatarFor,
  defaultAvatars,
  isAnimatedCat,
} from './account';

const labelsFor = (role: Role) =>
  accountMenuItems({ role, username: 'max' }).map(({ label }) => label);

describe('accountMenuItems', () => {
  it('gives students their profile, progress, submissions and sign-out', () => {
    expect(labelsFor('USER')).toEqual([
      'Mochila',
      'Mi perfil',
      'Tu progreso',
      'Mis aportes',
      'Configuración',
      'Cerrar sesión',
    ]);
  });

  it.each(['MODERATOR', 'ADMIN', 'SUPERADMIN'] as const)('adds Moderación for %s', (role) => {
    expect(labelsFor(role)).toEqual([
      'Mochila',
      'Mi perfil',
      'Tu progreso',
      'Mis aportes',
      'Configuración',
      'Moderación',
      'Cerrar sesión',
    ]);
  });

  it('links each entry to its page and marks sign-out as an action', () => {
    expect(accountMenuItems({ role: 'ADMIN', username: 'max' })).toEqual([
      expect.objectContaining({ label: 'Mochila', href: '/mi-espacio/mochila' }),
      expect.objectContaining({ label: 'Mi perfil', href: '/usuarios/max' }),
      expect.objectContaining({ label: 'Tu progreso', href: '/mi-espacio/progreso' }),
      expect.objectContaining({ label: 'Mis aportes', href: '/mi-espacio/aportes' }),
      expect.objectContaining({ label: 'Configuración', href: '/mi-espacio/configuracion' }),
      expect.objectContaining({ label: 'Moderación', href: '/admin' }),
      expect.objectContaining({ label: 'Cerrar sesión', action: 'logout' }),
    ]);
  });
});

describe('defaultAvatarFor', () => {
  it('always gives the same user the same cat', () => {
    expect(defaultAvatarFor('cm1a2b3c4')).toBe(defaultAvatarFor('cm1a2b3c4'));
  });

  it('spreads users across every default cat', () => {
    const used = new Set(
      Array.from({ length: 60 }, (_, index) => defaultAvatarFor(`user-${index}`)),
    );

    expect(used).toEqual(new Set(defaultAvatars));
  });

  it('serves the cats from public/avatars', () => {
    expect(defaultAvatars).toEqual([
      '/avatars/birrete.webp',
      '/avatars/crema.webp',
      '/avatars/guino.webp',
      '/avatars/max.webp',
    ]);
  });
});

describe('avatarSrc (reputation/profile-customization)', () => {
  it('shows the chosen cat over the photo', () => {
    expect(avatarSrc({ id: 'u1', avatarUrl: '/foto.webp', avatarCat: 'gato-lentes' })).toBe(
      '/avatars/gato-lentes.webp',
    );
  });

  it('draws the animated cat with the crema art', () => {
    expect(avatarSrc({ id: 'u1', avatarUrl: null, avatarCat: 'gato-animado' })).toBe(
      '/avatars/crema.webp',
    );
    expect(isAnimatedCat('gato-animado')).toBe(true);
    expect(isAnimatedCat('crema')).toBe(false);
  });

  it('falls back to the photo, then to the cat assigned by id', () => {
    expect(avatarSrc({ id: 'u1', avatarUrl: '/foto.webp', avatarCat: null })).toBe('/foto.webp');
    expect(avatarSrc({ id: 'u1', avatarUrl: null })).toBe(defaultAvatarFor('u1'));
  });
});
