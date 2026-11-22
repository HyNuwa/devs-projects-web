import { BadRequestException, Injectable } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateEventDto, EventDateDto } from './dto/create-event.dto';
import { normalizeEventTitle } from './event-rules';

const eventSelect = {
  id: true,
  authorId: true,
  facultyId: true,
  title: true,
  description: true,
  category: true,
  audience: true,
  modality: true,
  place: true,
  onlineUrl: true,
  registrationUrl: true,
  capacity: true,
  isFree: true,
  priceNote: true,
  status: true,
  interestCount: true,
  createdAt: true,
  updatedAt: true,
  dates: {
    select: { id: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: 'asc' },
  },
} satisfies Prisma.EventSelect;

/**
 * When an evento is created, each fecha starts in the future and less than one
 * year away. Edits may keep fechas that already passed, so this is not in the DTO.
 */
function newFechaProblems(dates: EventDateDto[], now: Date) {
  const yearAway = new Date(now);
  yearAway.setUTCFullYear(yearAway.getUTCFullYear() + 1);
  return dates.flatMap(({ startsAt }, index) => {
    const start = new Date(startsAt).getTime();
    const field = `dates.${index}.startsAt`;
    if (start <= now.getTime()) {
      return [`${field}: la fecha ${index + 1} tiene que empezar en el futuro`];
    }
    if (start >= yearAway.getTime()) {
      return [
        `${field}: la fecha ${index + 1} tiene que empezar dentro del próximo año`,
      ];
    }
    return [];
  });
}

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: string, dto: CreateEventDto, now = new Date()) {
    const problems = newFechaProblems(dto.dates, now);
    if (problems.length > 0) throw new BadRequestException(problems);
    await this.assertFacultyExists(dto.facultyId);

    // TODO(2.4): the creation limit, the duplicate check and revisión previa decide
    // the status; until then every evento takes the straight publish path.
    const event = await this.prisma.event.create({
      data: {
        authorId,
        facultyId: dto.facultyId,
        title: dto.title,
        normalizedTitle: normalizeEventTitle(dto.title),
        description: dto.description,
        category: dto.category,
        audience: dto.audience,
        modality: dto.modality,
        place: dto.place ?? null,
        onlineUrl: dto.onlineUrl ?? null,
        registrationUrl: dto.registrationUrl ?? null,
        capacity: dto.capacity ?? null,
        isFree: dto.isFree ?? false,
        priceNote: dto.priceNote ?? null,
        status: 'PUBLISHED',
        dates: {
          create: dto.dates.map(({ startsAt, endsAt }) => ({
            startsAt: new Date(startsAt),
            endsAt: endsAt ? new Date(endsAt) : null,
          })),
        },
      },
      select: eventSelect,
    });

    return { event, outcome: 'PUBLISHED' as const, reason: null };
  }

  private async assertFacultyExists(facultyId: string) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { id: facultyId },
      select: { id: true },
    });
    if (!faculty) {
      throw new BadRequestException([
        'facultyId: la facultad elegida no existe',
      ]);
    }
  }
}
