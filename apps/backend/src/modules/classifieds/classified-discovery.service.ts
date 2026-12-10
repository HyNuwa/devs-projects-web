import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { tagFilterKey, tagSearchKey } from '../../common/tags/publication-tags';
import {
  ClassifiedCategory,
  ClassifiedIntent,
  EventModality,
  Prisma,
} from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { lockClassifiedNotice } from '../moderation/targets';
import { normalizeClassifiedText } from './classified-input';
import { classifiedPublicWhere } from './classified-visibility';
import { noticeSelect } from './classifieds.service';

type Query = Record<string, unknown>;
const itemIntents: ClassifiedIntent[] = ['SELL', 'SEEK_ITEM'];
const tutorIntents: ClassifiedIntent[] = ['OFFER_TUTORING', 'SEEK_TUTORING'];
const PAGE_SIZE = 24;
const MAX_OFFSET = 10_000;
const unavailable = () => new NotFoundException('Aviso no disponible.');

function choice<T extends string>(
  value: unknown,
  values: readonly T[],
  name: string,
) {
  if (value === undefined) return undefined;
  const match = values.find((candidate) => value === candidate);
  if (!match)
    throw new BadRequestException(`${name}: elegí una opción válida.`);
  return match;
}

function uuid(value: unknown, name: string) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !isUUID(value))
    throw new BadRequestException(`${name} no válida.`);
  return value;
}

function number(value: unknown, name: string, max: number) {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !/^\d{1,10}$/.test(value) ||
    Number(value) > max
  ) {
    throw new BadRequestException(`${name} no válido.`);
  }
  return Number(value);
}

function queryMatch(q: string): Prisma.ClassifiedNoticeWhereInput {
  const folded = normalizeClassifiedText(q);
  const tag = tagSearchKey(q).replace(/[\\%_]/g, '\\$&');
  return folded || tag
    ? {
        OR: [
          ...(folded
            ? [
                { normalizedTitle: { contains: folded } },
                { normalizedDescription: { contains: folded } },
              ]
            : []),
          ...(tag
            ? [
                {
                  status: 'PUBLISHED' as const,
                  tags: { some: { key: { contains: tag } } },
                },
              ]
            : []),
        ],
      }
    : { id: { in: [] } };
}

const orderBy = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.ClassifiedNoticeOrderByWithRelationInput[];

@Injectable()
export class ClassifiedDiscoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(viewer: string | undefined, query: Query) {
    const {
      q,
      tab,
      intent,
      category,
      subjectId,
      facultyId,
      preferredFacultyId,
      modality,
      availability,
      maxPrice,
      saved,
      offset,
      tag,
    } = query;
    if (q !== undefined && (typeof q !== 'string' || q.length > 120)) {
      throw new BadRequestException(
        'La búsqueda necesita hasta 120 caracteres.',
      );
    }
    if (saved !== undefined && saved !== 'true')
      throw new BadRequestException('Filtro de guardados no válido.');
    if (saved && !viewer)
      throw new UnauthorizedException('Ingresá para ver tus avisos guardados.');
    const group = choice(tab, ['items', 'tutoring'] as const, 'Vista');
    const oneIntent = choice(
      intent,
      Object.values(ClassifiedIntent),
      'Intención',
    );
    const intents =
      group === 'items'
        ? itemIntents
        : group === 'tutoring'
          ? tutorIntents
          : undefined;
    const selectedCategory = choice(
      category,
      Object.values(ClassifiedCategory),
      'Categoría',
    );
    const selectedModality = choice(
      modality,
      Object.values(EventModality),
      'Modalidad',
    );
    const school = uuid(facultyId, 'Facultad');
    const preferred = uuid(preferredFacultyId, 'Facultad de referencia');
    const subject = uuid(subjectId, 'Materia');
    const tagKey = tagFilterKey(tag);
    const schedule = choice(
      availability,
      ['specified'] as const,
      'Disponibilidad',
    );
    const limitPrice = number(maxPrice, 'Precio', 2147483647);
    const skip = number(offset, 'Desplazamiento', MAX_OFFSET) ?? 0;
    const where: Prisma.ClassifiedNoticeWhereInput = {
      AND: [
        classifiedPublicWhere(),
        ...(q !== undefined ? [queryMatch(q)] : []),
        ...(intents ? [{ intent: { in: intents } }] : []),
        ...(limitPrice !== undefined
          ? [
              {
                OR: [
                  { price: { lte: limitPrice } },
                  { priceMode: 'FREE' as const },
                ],
              },
            ]
          : []),
      ],
      intent: oneIntent,
      category: selectedCategory,
      modality: selectedModality,
      facultyId: school,
      ...(tagKey
        ? { status: 'PUBLISHED', tags: { some: { key: tagKey } } }
        : {}),
      ...(schedule ? { schedule: { not: null } } : {}),
      ...(subject ? { subjects: { some: { subjectId: subject } } } : {}),
      ...(saved ? { saves: { some: { userId: viewer } } } : {}),
    };
    const records = await this.listPage(
      where,
      skip,
      school ? undefined : viewer,
      school ? undefined : preferred,
    );
    const items = records.slice(0, PAGE_SIZE);
    const marks =
      viewer && items.length
        ? await this.prisma.classifiedSave.findMany({
            where: {
              userId: viewer,
              noticeId: { in: items.map(({ id }) => id) },
            },
            select: { noticeId: true },
          })
        : [];
    const savedIds = new Set(marks.map(({ noticeId }) => noticeId));
    return {
      items: items.map((notice) => ({
        ...notice,
        tags: notice.status === 'PUBLISHED' ? notice.tags : [],
        saved: savedIds.has(notice.id),
      })),
      nextOffset:
        records.length > PAGE_SIZE && skip + PAGE_SIZE <= MAX_OFFSET
          ? skip + PAGE_SIZE
          : null,
    };
  }

  private async listPage(
    where: Prisma.ClassifiedNoticeWhereInput,
    offset: number,
    viewer?: string,
    preferred?: string,
  ) {
    const take = PAGE_SIZE + 1;
    if (!viewer && !preferred) {
      return this.prisma.classifiedNotice.findMany({
        where,
        select: noticeSelect,
        orderBy,
        skip: offset,
        take,
      });
    }
    return this.prisma.$transaction(
      async (tx) => {
        const plans = viewer
          ? await tx.userStudyPlan.findMany({
              where: { userId: viewer },
              select: {
                studyPlan: {
                  select: { career: { select: { facultyId: true } } },
                },
              },
            })
          : [];
        const ids = [
          ...new Set(plans.map(({ studyPlan }) => studyPlan.career.facultyId)),
        ];
        if (!ids.length && preferred) ids.push(preferred);

        const find = (
          filter: Prisma.ClassifiedNoticeWhereInput,
          skip: number,
          size: number,
        ) =>
          tx.classifiedNotice.findMany({
            where: filter,
            select: noticeSelect,
            orderBy,
            skip,
            take: size,
          });
        if (!ids.length) return find(where, offset, take);

        const own = { ...where, facultyId: { in: ids } };
        const first = await find(own, offset, take);
        if (first.length === take) return first;
        const skip =
          offset && !first.length
            ? Math.max(
                0,
                offset - (await tx.classifiedNotice.count({ where: own })),
              )
            : 0;
        const remaining = await find(
          { ...where, facultyId: { notIn: ids } },
          skip,
          take - first.length,
        );
        return [...first, ...remaining];
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async detail(id: string, viewer?: string) {
    const notice = await this.prisma.classifiedNotice.findFirst({
      where: { id, ...classifiedPublicWhere() },
      select: noticeSelect,
    });
    if (!notice) throw unavailable();
    const saved = viewer
      ? await this.prisma.classifiedSave.findUnique({
          where: { noticeId_userId: { noticeId: id, userId: viewer } },
          select: { noticeId: true },
        })
      : null;
    return {
      ...notice,
      tags: notice.status === 'PUBLISHED' ? notice.tags : [],
      saved: !!saved,
    };
  }

  async contact(id: string) {
    const notice = await this.prisma.classifiedNotice.findFirst({
      where: { id, ...classifiedPublicWhere() },
      select: { contactMethod: true, contactValue: true, title: true },
    });
    if (!notice) throw unavailable();
    const { contactMethod: method, contactValue: value } = notice;
    const href =
      method === 'WHATSAPP'
        ? `https://wa.me/${value}?text=${encodeURIComponent(`Hola! Te escribo por «${notice.title}» en DevsProject.`)}`
        : method === 'TELEGRAM'
          ? `https://t.me/${value}`
          : `mailto:${value}`;
    return { method, href };
  }

  async save(id: string, userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockClassifiedNotice(tx, id);
      if (
        !(await tx.classifiedNotice.findFirst({
          where: { id, ...classifiedPublicWhere() },
          select: { id: true },
        }))
      ) {
        throw unavailable();
      }
      await tx.classifiedSave.upsert({
        where: { noticeId_userId: { noticeId: id, userId } },
        create: { noticeId: id, userId },
        update: {},
      });
    });
    return { saved: true };
  }

  async unsave(id: string, userId: string) {
    await this.prisma.classifiedSave.deleteMany({
      where: { noticeId: id, userId },
    });
    return { saved: false };
  }

  search(q: string, limit: number, facultyId?: string) {
    return this.prisma.classifiedNotice.findMany({
      where: { AND: [classifiedPublicWhere(), queryMatch(q)], facultyId },
      select: { id: true, title: true, intent: true },
      orderBy,
      take: limit,
    });
  }
}
