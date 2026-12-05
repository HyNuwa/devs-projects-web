import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { EventListingService } from '../events/event-listing.service';
import { ClassifiedDiscoveryService } from '../classifieds/classified-discovery.service';
import { DiscoveryService } from './discovery.service';

describe('DiscoveryService', () => {
  let service: DiscoveryService;

  const prisma = {
    subject: { findMany: jest.fn() },
    material: { findMany: jest.fn() },
  };
  const eventListing = { search: jest.fn().mockResolvedValue([]) };
  const classifieds = { search: jest.fn().mockResolvedValue([]) };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscoveryService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: EventListingService,
          useValue: eventListing,
        },
        {
          provide: ClassifiedDiscoveryService,
          useValue: classifieds,
        },
      ],
    }).compile();

    service = module.get<DiscoveryService>(DiscoveryService);
  });

  it('agrupa materias antes de recursos y consulta con la clave sin acentos', async () => {
    prisma.subject.findMany.mockResolvedValue([
      {
        id: 'subject-1',
        code: 'S2-14',
        name: 'Algoritmos y Estructuras de Datos',
        searchKey: 'algoritmos y estructuras de datos s2-14',
      },
    ]);
    prisma.material.findMany.mockResolvedValue([
      {
        id: 'material-1',
        title: 'Parcial resuelto de algoritmos',
        searchKey: 'parcial resuelto de algoritmos',
        resourceType: 'PARCIAL',
        subject: {
          id: 'subject-1',
          code: 'S2-14',
          name: 'Algoritmos y Estructuras de Datos',
        },
      },
    ]);

    const result = await service.getSuggestions({
      q: '  ÁLGORITMOS ',
      limit: 4,
    });

    expect(Object.keys(result)).toEqual([
      'subjects',
      'materials',
      'events',
      'classifieds',
    ]);
    expect(result).toEqual({
      subjects: [
        {
          kind: 'SUBJECT',
          id: 'subject-1',
          code: 'S2-14',
          name: 'Algoritmos y Estructuras de Datos',
        },
      ],
      materials: [
        {
          kind: 'MATERIAL',
          id: 'material-1',
          title: 'Parcial resuelto de algoritmos',
          resourceType: 'PARCIAL',
          subject: {
            id: 'subject-1',
            code: 'S2-14',
            name: 'Algoritmos y Estructuras de Datos',
          },
        },
      ],
      events: [],
      classifieds: [],
    });
    expect(prisma.subject.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { searchKey: { contains: 'algoritmos' } },
        take: 4,
      }),
    );
    expect(prisma.material.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          searchKey: { contains: 'algoritmos' },
          isDeleted: false,
          OR: expect.arrayContaining([{ publicationStatus: 'PUBLISHED' }]),
        },
        take: 4,
      }),
    );
    expect(eventListing.search).toHaveBeenCalledWith(
      '  ÁLGORITMOS ',
      4,
      undefined,
    );
    expect(classifieds.search).toHaveBeenCalledWith(
      '  ÁLGORITMOS ',
      4,
      undefined,
    );
  });

  it('solo consulta materias en el alcance subjects', async () => {
    const facultyId = '30000000-0000-4000-8000-000000000001';
    const subject = { id: 'subject-1', code: '06', name: 'Álgebra' };
    const query = {
      q: 'Álgebra',
      limit: 8,
      facultyId,
      scope: 'subjects' as const,
    };
    prisma.subject.findMany.mockResolvedValue([
      { ...subject, searchKey: 'algebra 06' },
    ]);
    prisma.material.findMany.mockResolvedValue([]);

    const result = await service.getSuggestions(query);

    expect(prisma.material.findMany).not.toHaveBeenCalled();
    expect(eventListing.search).not.toHaveBeenCalled();
    expect(classifieds.search).not.toHaveBeenCalled();
    expect(prisma.subject.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.subject.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { searchKey: { contains: 'algebra' }, facultyId },
        take: 8,
      }),
    );
    expect(result).toEqual({
      subjects: [{ kind: 'SUBJECT', ...subject }],
      materials: [],
      events: [],
      classifieds: [],
    });
  });

  it('no expone resultados que no coincidan con la consulta actual', async () => {
    prisma.subject.findMany.mockResolvedValue([
      {
        id: 'subject-1',
        code: null,
        name: 'Geometría',
        searchKey: 'geometria',
      },
    ]);
    prisma.material.findMany.mockResolvedValue([
      {
        id: 'material-1',
        title: 'Apunte de geometría',
        searchKey: 'geometria',
        resourceType: 'APUNTE',
        subject: { id: 'subject-1', code: null, name: 'Geometría' },
      },
    ]);

    await expect(service.getSuggestions({ q: 'álgebra' })).resolves.toEqual({
      subjects: [],
      materials: [],
      events: [],
      classifieds: [],
    });
  });

  it('devuelve grupos vacíos explícitos cuando no hay coincidencias', async () => {
    prisma.subject.findMany.mockResolvedValue([]);
    prisma.material.findMany.mockResolvedValue([]);

    await expect(
      service.getSuggestions({ q: 'sin coincidencias' }),
    ).resolves.toEqual({
      subjects: [],
      materials: [],
      events: [],
      classifieds: [],
    });
  });
});
