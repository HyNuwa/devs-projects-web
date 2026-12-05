import type { Notice } from '@/lib/classifieds-client';
import type { Material } from '@/types/material';

/** A public material as `GET /discovery/materials` returns it. */
export function homeMaterial(overrides: Partial<Material> = {}): Material {
  return {
    id: 'material-1',
    title: 'Parcial 2 resuelto',
    description: null,
    fileUrl: 'https://example.test/material-1.pdf',
    fileType: 'application/pdf',
    fileSize: '1200000',
    thumbnailUrl: null,
    authorId: 'author-1',
    subjectId: 'subject-am1',
    resourceType: 'PARCIAL',
    academicYear: 2025,
    professorId: 'professor-1',
    shift: null,
    downloadCount: 0,
    avgRating: '0',
    ratingCount: 0,
    createdAt: '2026-11-30T12:00:00.000Z',
    updatedAt: '2026-11-30T12:00:00.000Z',
    author: { id: 'author-1', username: 'luciana', displayName: null, avatarUrl: null },
    subject: { id: 'subject-am1', name: 'Análisis Matemático I', code: 'AM1' },
    professor: { id: 'professor-1', name: 'Gómez' },
    helpfulCount: 38,
    commentCount: 0,
    starSummary: { average: '0', count: 0 },
    commentSummary: { count: 0 },
    preview: {
      capability: 'PDF',
      url: 'https://example.test/material-1.pdf',
      canPreview: true,
      downloadUrl: 'https://example.test/material-1.pdf',
      fallback: { reason: 'UNAVAILABLE', downloadUrl: 'https://example.test/material-1.pdf' },
    },
    ...overrides,
  };
}

/** A public aviso as `GET /classifieds` lists it. */
export function homeNotice(overrides: Partial<Notice> = {}): Notice {
  return {
    id: 'notice-1',
    title: 'Calculadora Casio fx-991LA X',
    description: 'Poco uso, con funda.',
    intent: 'SELL',
    category: 'CALCULATORS',
    condition: null,
    delivery: null,
    modality: null,
    schedule: null,
    price: 35000,
    priceMode: 'FIXED',
    facultyId: 'faculty-fi',
    faculty: { id: 'faculty-fi', shortName: 'FI' },
    authorId: 'author-1',
    author: { username: 'camila', displayName: 'Camila R.' },
    subjects: [],
    photos: [],
    saved: false,
    expiresAt: '2027-01-30T12:00:00.000Z',
    status: 'PUBLISHED',
    availability: 'ACTIVE',
    reviewReason: null,
    ...overrides,
  };
}

export const pageOf = <T>(data: T[], total = data.length) => ({
  data,
  meta: { page: 1, limit: data.length || 1, total, totalPages: total ? 1 : 0 },
});
