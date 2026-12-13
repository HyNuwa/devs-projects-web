import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { EventListingService } from '../events/event-listing.service';
import { ClassifiedDiscoveryService } from '../classifieds/classified-discovery.service';
import { DiscoveryCourseReviewSort } from './dto/discovery-course-reviews.dto';
import { DiscoveryService } from './discovery.service';

describe('DiscoveryService course-review discovery', () => {
  let service: DiscoveryService;

  const prisma = {
    courseReview: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const review = {
    id: 'review-1',
    academicYear: 2026,
    shift: 'TARDE',
    condition: 'REGULAR',
    attempt: 'PRIMERA_CURSADA',
    difficulty: 'ALTA',
    recommendation: 4,
    professorName: null,
    comment: 'La guía práctica ayudó a preparar cada parcial con tiempo.',
    isAnonymous: false,
    createdAt: new Date('2026-08-28T00:00:00.000Z'),
    updatedAt: new Date('2026-08-29T00:00:00.000Z'),
    subject: {
      id: 'subject-1',
      code: 'S2-14',
      name: 'Algoritmos y Estructuras de Datos',
    },
    professor: { id: 'professor-1', name: 'Laura Quiroga' },
    user: {
      id: 'user-1',
      username: 'luciana-g',
      avatarUrl: 'https://cdn.example.com/luciana.png',
      maxLevel: 1,
      profileCustomization: { avatarCat: 'crema' },
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );
    prisma.courseReview.findMany.mockResolvedValue([review]);
    prisma.courseReview.count.mockResolvedValue(1);
    prisma.courseReview.aggregate.mockResolvedValue({
      _avg: { recommendation: 4 },
      _count: 1,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscoveryService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: EventListingService,
          useValue: { search: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: ClassifiedDiscoveryService,
          useValue: { search: jest.fn().mockResolvedValue([]) },
        },
      ],
    }).compile();

    service = module.get<DiscoveryService>(DiscoveryService);
  });

  it('pagina reseñas públicas recientes, preserva cada cursada y proyecta el autor de forma segura', async () => {
    const anonymousReview = {
      ...review,
      id: 'review-2',
      isAnonymous: true,
      user: { username: 'identidad-privada' },
      subject: { ...review.subject, code: null },
    };
    prisma.courseReview.findMany.mockResolvedValue([review, anonymousReview]);
    prisma.courseReview.count.mockResolvedValue(3);
    prisma.courseReview.aggregate.mockResolvedValue({
      _avg: { recommendation: 4.33 },
      _count: 3,
    });

    const result = await service.getCourseReviews({ page: 2, limit: 2 });

    expect(result).toEqual({
      data: [
        expect.objectContaining({
          id: 'review-1',
          author: {
            id: 'user-1',
            username: 'luciana-g',
            avatarUrl: 'https://cdn.example.com/luciana.png',
            avatarCat: 'crema',
          },
          subject: expect.objectContaining({ href: '/materias/S2-14' }),
        }),
        expect.objectContaining({
          id: 'review-2',
          author: { username: 'Anónimo' },
          subject: expect.objectContaining({ href: '/materias/subject-1' }),
        }),
      ],
      aggregate: { averageRecommendation: 4.33, reviewCount: 3 },
      meta: { page: 2, limit: 2, total: 3, totalPages: 2 },
    });
    expect(result.data[1]).not.toHaveProperty('isAnonymous');
    expect(result.data[1]).not.toHaveProperty('user');
    expect(result.data[1]).not.toHaveProperty('userId');
    expect(prisma.courseReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: expect.arrayContaining([{ publicationStatus: 'PUBLISHED' }]),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: 2,
        take: 2,
      }),
    );
  });

  it('aplica todos los filtros soportados y excluye entradas retiradas de lista, conteo y promedio', async () => {
    await service.getCourseReviews({
      subjectId: 'subject-1',
      academicYear: 2026,
      professorId: 'professor-1',
      difficulty: 'ALTA',
      attempt: 'PRIMERA_RECURSADA',
    });

    const where = {
      OR: expect.arrayContaining([{ publicationStatus: 'PUBLISHED' }]),
      subjectId: 'subject-1',
      academicYear: 2026,
      professorId: 'professor-1',
      difficulty: 'ALTA',
      attempt: 'PRIMERA_RECURSADA',
    };
    expect(prisma.courseReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where }),
    );
    expect(prisma.courseReview.count).toHaveBeenCalledWith({ where });
    expect(prisma.courseReview.aggregate).toHaveBeenCalledWith({
      where,
      _avg: { recommendation: true },
      _count: true,
    });
  });

  it.each([
    [
      DiscoveryCourseReviewSort.STARS_ASC,
      [{ recommendation: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    ],
    [
      DiscoveryCourseReviewSort.STARS_DESC,
      [{ recommendation: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
    ],
  ])('ordena por estrellas de forma estable: %s', async (sort, orderBy) => {
    await service.getCourseReviews({ sort });

    expect(prisma.courseReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy }),
    );
  });

  it('recorta el extracto sin cargar detalles ni relaciones adicionales por reseña', async () => {
    prisma.courseReview.findMany.mockResolvedValue([
      {
        ...review,
        comment: 'a'.repeat(400),
      },
    ]);

    const result = await service.getCourseReviews({});

    expect(result.data[0].excerpt).toHaveLength(361);
    expect(result.data[0].excerpt?.endsWith('…')).toBe(true);
    expect(prisma.courseReview.findMany).toHaveBeenCalledTimes(1);
  });

  it('mantiene un presupuesto fijo para la página, el total y el agregado', async () => {
    prisma.courseReview.findMany.mockResolvedValue([
      review,
      { ...review, id: 'review-2' },
      { ...review, id: 'review-3' },
    ]);
    prisma.courseReview.count.mockResolvedValue(3);
    prisma.courseReview.aggregate.mockResolvedValue({
      _avg: { recommendation: 4 },
      _count: 3,
    });

    await service.getCourseReviews({ limit: 3 });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.courseReview.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.courseReview.count).toHaveBeenCalledTimes(1);
    expect(prisma.courseReview.aggregate).toHaveBeenCalledTimes(1);
    expect(prisma.courseReview.findFirst).not.toHaveBeenCalled();
  });

  it('mantiene un offset serializable para páginas muy grandes sin perder el total', async () => {
    prisma.courseReview.findMany.mockResolvedValue([]);
    prisma.courseReview.count.mockResolvedValue(12);
    prisma.courseReview.aggregate.mockResolvedValue({
      _avg: { recommendation: 4 },
      _count: 12,
    });

    const page = Number.MAX_SAFE_INTEGER;
    const result = await service.getCourseReviews({ page, limit: 10 });

    expect(prisma.courseReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 2_147_483_647,
        take: 10,
      }),
    );
    expect(result).toEqual({
      data: [],
      aggregate: { averageRecommendation: 4, reviewCount: 12 },
      meta: { page, limit: 10, total: 12, totalPages: 2 },
    });
  });

  it('expone el detalle visible sin identidad privada y oculta retiradas como no encontradas', async () => {
    prisma.courseReview.findFirst.mockResolvedValue({
      ...review,
      isAnonymous: true,
    });

    await expect(service.getCourseReviewDetail('review-1')).resolves.toEqual(
      expect.objectContaining({
        author: { username: 'Anónimo' },
        comment: review.comment,
      }),
    );
    expect(prisma.courseReview.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'review-1',
          OR: expect.arrayContaining([{ publicationStatus: 'PUBLISHED' }]),
        },
      }),
    );
    expect(prisma.courseReview.findFirst).toHaveBeenCalledTimes(1);
    prisma.courseReview.findFirst.mockResolvedValue(null);
    await expect(service.getCourseReviewDetail('removed-1')).rejects.toThrow(
      'Reseña no encontrada',
    );
  });
});
