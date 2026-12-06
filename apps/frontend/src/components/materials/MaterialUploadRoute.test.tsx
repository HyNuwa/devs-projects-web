import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => [] as string[]);
vi.mock('next/server', () => ({
  connection: async () => {
    calls.push('request');
  },
}));
vi.mock('@/lib/catalog-client', () => ({
  getUniversities: async () => {
    calls.push('catalog');
    return [];
  },
}));
vi.mock('./MaterialUploadDialog', () => ({ MaterialUploadDialog: () => null }));
vi.mock('@/components/layout/SiteHeader', () => ({ SiteHeader: () => null }));
vi.mock('@/components/browse/UniversitiesView', () => ({ UniversitiesView: () => null }));

import InterceptedMaterialUpload from '@/app/@upload/(.)materiales/nuevo/page';
import NuevoMaterialPage from '@/app/(focus)/materiales/nuevo/page';

beforeEach(() => {
  calls.length = 0;
});
describe('upload route request boundaries', () => {
  it.each([
    ['intercepted', InterceptedMaterialUpload],
    ['direct', NuevoMaterialPage],
  ] as const)('%s loads its catalog only after entering request time', async (_name, page) => {
    await page({ searchParams: Promise.resolve({ subjectId: 'subject-id' }) });
    expect(calls).toEqual(['request', 'catalog']);
  });
});
