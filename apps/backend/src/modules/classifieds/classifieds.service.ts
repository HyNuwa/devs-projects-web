import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Role } from '../../generated/prisma';
import { tagSelect } from '../../common/tags/publication-tags';
import { PrismaService } from '../../prisma/prisma.service';
import { PublicationPolicy } from '../moderation/publication-policy.service';
import { lockClassifiedNotice } from '../moderation/targets';
import {
  containsShortenedLink,
  isTutoring,
  parseClassifiedInput,
} from './classified-input';
import { type SessionUser } from '../events/optional-session.guard';
import { scopeOf } from '../moderation/scope';
import { ClassifiedPhotos } from './classified-photos';
import { classifiedPublicWhere } from './classified-visibility';

const DAY_MS = 86_400_000;
const DAILY_LIMIT = 5;
export const noticeLifetime = 30 * DAY_MS;

export const noticeSelect = {
  id: true,
  authorId: true,
  facultyId: true,
  intent: true,
  title: true,
  description: true,
  tags: tagSelect,
  category: true,
  condition: true,
  delivery: true,
  priceMode: true,
  price: true,
  modality: true,
  schedule: true,
  status: true,
  availability: true,
  reviewReason: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: { id: true, username: true, displayName: true, avatarUrl: true },
  },
  faculty: { select: { id: true, name: true, shortName: true } },
  subjects: {
    select: { subject: { select: { id: true, name: true, code: true } } },
  },
  photos: {
    orderBy: { position: 'asc' },
    select: { id: true, position: true },
  },
} satisfies Prisma.ClassifiedNoticeSelect;

@Injectable()
export class ClassifiedsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PublicationPolicy,
    private readonly photos: ClassifiedPhotos,
  ) {}

  async create(
    authorId: string,
    input: unknown,
    files: Express.Multer.File[] = [],
  ) {
    const { subjectIds, tags, ...fields } = parseClassifiedInput(input);
    await this.assertCreationLimit(this.prisma, authorId, new Date());
    const images = await this.preparePhotos(fields.intent, files);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockAuthor(tx, authorId);
        const now = new Date();
        await this.assertCreationLimit(tx, authorId, now);
        await this.validateCatalog(tx, fields.facultyId, subjectIds);
        await this.assertUnique(tx, authorId, fields, now);
        const reason = await this.reviewReason(
          tx,
          authorId,
          { ...fields, tags },
          now,
        );
        const notice = await tx.classifiedNotice.create({
          data: {
            ...fields,
            authorId,
            expiresAt: new Date(now.getTime() + noticeLifetime),
            status: reason ? 'PENDING_REVIEW' : 'PUBLISHED',
            reviewReason: reason,
            tags: { create: tags },
            subjects: {
              create: subjectIds.map((subjectId) => ({ subjectId })),
            },
            photos: { create: await this.photos.persist(images) },
          },
          select: noticeSelect,
        });
        if (reason) {
          await this.policy.openPriorReview(
            tx,
            { type: 'CLASSIFIED', id: notice.id },
            authorId,
            reason,
            notice.title,
          );
        }
        return notice;
      });
    } catch (error) {
      await this.photos.remove(images);
      throw error;
    }
  }

  async editable(authorId: string, id: string) {
    const notice = await this.prisma.classifiedNotice.findFirst({
      where: { id, authorId, deletedAt: null },
      select: { ...noticeSelect, contactMethod: true, contactValue: true },
    });
    if (!notice) throw new NotFoundException('Aviso no disponible.');
    return notice;
  }

  async edit(
    authorId: string,
    id: string,
    input: unknown,
    files: Express.Multer.File[] = [],
    replace = false,
  ) {
    const { subjectIds, tags, ...fields } = parseClassifiedInput(input);
    const images = await this.preparePhotos(fields.intent, files);
    let replaced: { storageKey: string }[] = [];
    let result;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        await this.lockAuthor(tx, authorId);
        const current = await this.lockOwnedNotice(tx, authorId, id);
        if (current.status === 'REMOVED' || current.status === 'HIDDEN') {
          throw new ConflictException(
            'No podés editar el aviso mientras moderación lo mantenga fuera de la vista pública.',
          );
        }
        if (current.intent !== fields.intent) {
          throw new BadRequestException(
            'No podés cambiar la intención de un aviso ya creado.',
          );
        }
        const now = new Date();
        await this.validateCatalog(tx, fields.facultyId, subjectIds);
        await this.assertUnique(tx, authorId, fields, now, id);
        const resubmits = current.status === 'REJECTED';
        const reason = resubmits
          ? 'RESUBMITTED'
          : current.status === 'PUBLISHED'
            ? await this.reviewReason(tx, authorId, { ...fields, tags }, now)
            : null;
        if (
          reason &&
          !resubmits &&
          (await tx.moderationCase.count({
            where: { classifiedId: id, kind: 'REPORTS', status: 'OPEN' },
          }))
        ) {
          throw new ConflictException(
            'Este aviso tiene reportes pendientes de revisión.',
          );
        }
        if (replace)
          replaced = await tx.classifiedPhoto.findMany({
            where: { noticeId: id },
            select: { storageKey: true },
          });
        const photos = replace
          ? { deleteMany: {}, create: await this.photos.persist(images) }
          : undefined;
        const notice = await tx.classifiedNotice.update({
          where: { id },
          data: {
            ...fields,
            tags:
              tags === undefined ? undefined : { deleteMany: {}, create: tags },
            subjects: {
              deleteMany: {},
              create: subjectIds.map((subjectId) => ({ subjectId })),
            },
            photos,
            ...(reason
              ? { status: 'PENDING_REVIEW', reviewReason: reason }
              : {}),
          },
          select: noticeSelect,
        });
        if (reason) {
          await this.policy.openPriorReview(
            tx,
            { type: 'CLASSIFIED', id },
            authorId,
            reason,
            notice.title,
            resubmits ? 'RESUBMITTED' : 'PRIOR_REVIEW_OPENED',
            !resubmits,
          );
        }
        return notice;
      });
    } catch (error) {
      await this.photos.remove(images);
      throw error;
    }
    await this.photos.remove(replaced);
    return result;
  }

  async availability(
    authorId: string,
    id: string,
    input: { action?: unknown } | undefined,
  ) {
    const action = input?.action;
    if (action !== 'pause' && action !== 'renew' && action !== 'sell') {
      throw new BadRequestException('Elegí una acción válida para el aviso.');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.lockAuthor(tx, authorId);
      const notice = await this.lockOwnedNotice(tx, authorId, id);
      if (action === 'sell' && notice.intent !== 'SELL') {
        throw new BadRequestException(
          'Solo podés marcar como vendido un aviso de venta.',
        );
      }
      const now = new Date();
      if (action === 'renew')
        await this.assertUnique(tx, authorId, notice, now, id);
      return tx.classifiedNotice.update({
        where: { id },
        data: {
          availability:
            action === 'pause'
              ? 'PAUSED'
              : action === 'sell'
                ? 'SOLD'
                : 'ACTIVE',
          ...(action === 'renew'
            ? { expiresAt: new Date(now.getTime() + noticeLifetime) }
            : {}),
        },
        select: noticeSelect,
      });
    });
  }

  async delete(authorId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.lockOwnedNotice(tx, authorId, id);
      await tx.classifiedNotice.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
  }

  async photo(id: string, photoId: string, viewer: SessionUser | null) {
    const scope = viewer
      ? await scopeOf(this.prisma, { id: viewer.id, role: viewer.role as Role })
      : [];
    const accessible: Prisma.ClassifiedNoticeWhereInput[] = [
      classifiedPublicWhere(),
    ];
    if (viewer) accessible.push({ authorId: viewer.id, deletedAt: null });
    if (scope !== 'ALL' && scope.length > 0) {
      accessible.push({ facultyId: { in: scope } });
    }
    const photo = await this.prisma.classifiedPhoto.findFirst({
      where: {
        id: photoId,
        noticeId: id,
        notice: scope === 'ALL' ? undefined : { OR: accessible },
      },
      select: { storageKey: true },
    });
    if (!photo) throw new NotFoundException('Foto no disponible.');
    return this.photos.read(photo.storageKey);
  }

  private preparePhotos(
    intent: ReturnType<typeof parseClassifiedInput>['intent'],
    files: Express.Multer.File[],
  ) {
    if (files.length && isTutoring(intent)) {
      throw new BadRequestException('Los avisos de tutoría no admiten fotos.');
    }
    return this.photos.prepare(files);
  }

  private async lockAuthor(tx: Prisma.TransactionClient, authorId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`classifieds:${authorId}`}))`;
  }

  private async assertCreationLimit(
    db: Pick<Prisma.TransactionClient, 'classifiedNotice'>,
    authorId: string,
    now: Date,
  ) {
    const created = await db.classifiedNotice.findMany({
      where: { authorId, createdAt: { gt: new Date(now.getTime() - DAY_MS) } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
      take: DAILY_LIMIT,
    });
    if (created.length >= DAILY_LIMIT) {
      throw new HttpException(
        {
          message: 'Llegaste al límite de cinco avisos en 24 horas.',
          retryAt: new Date(created[0].createdAt.getTime() + DAY_MS),
        },
        429,
      );
    }
  }

  private async lockOwnedNotice(
    tx: Prisma.TransactionClient,
    authorId: string,
    id: string,
  ) {
    await lockClassifiedNotice(tx, id);
    const notice = await tx.classifiedNotice.findFirst({
      where: { id, authorId, deletedAt: null },
    });
    if (!notice) throw new NotFoundException('Aviso no disponible.');
    return notice;
  }

  private async validateCatalog(
    tx: Prisma.TransactionClient,
    facultyId: string,
    subjectIds: string[],
  ) {
    if (
      !(await tx.faculty.findUnique({
        where: { id: facultyId },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('Elegí una facultad válida.');
    }
    if (
      subjectIds.length > 0 &&
      (await tx.subject.count({
        where: { id: { in: subjectIds }, facultyId },
      })) !== subjectIds.length
    ) {
      throw new BadRequestException(
        'Elegí materias de la facultad seleccionada.',
      );
    }
  }

  private async assertUnique(
    tx: Prisma.TransactionClient,
    authorId: string,
    fields: Pick<
      ReturnType<typeof parseClassifiedInput>,
      'intent' | 'normalizedTitle'
    >,
    now: Date,
    id?: string,
  ) {
    const other = await tx.classifiedNotice.findFirst({
      where: {
        intent: fields.intent,
        normalizedTitle: fields.normalizedTitle,
        authorId,
        deletedAt: null,
        expiresAt: { gt: now },
        availability: 'ACTIVE',
        status: { in: ['PUBLISHED', 'PENDING_REVIEW', 'HIDDEN'] },
        ...(id ? { id: { not: id } } : {}),
      },
      select: { id: true },
    });
    if (other)
      throw new ConflictException({
        message: 'Ya tenés un aviso igual.',
        noticeId: other.id,
      });
  }

  private async reviewReason(
    tx: Prisma.TransactionClient,
    authorId: string,
    fields:
      | ReturnType<typeof parseClassifiedInput>
      | Omit<ReturnType<typeof parseClassifiedInput>, 'subjectIds'>,
    now: Date,
  ) {
    return (
      (await this.policy.priorReviewFor(authorId, now, tx)) ??
      (containsShortenedLink(
        fields.title,
        fields.description,
        fields.condition,
        fields.schedule,
        fields.delivery,
        ...(fields.tags ?? []).map(({ label }) => label),
      )
        ? 'URL_SHORTENER'
        : null)
    );
  }
}
