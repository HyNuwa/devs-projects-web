import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import {
  publicVisibility,
  publicVisibilitySql,
} from '../moderation/visibility';
import { SavedMaterialsQueryDto } from './dto/saved-materials-query.dto';
import { lockSavedOwner } from './saved-owner-lock';

const summarySelect = {
  id: true,
  name: true,
  createdAt: true,
  updatedAt: true,
} as const;
const available = () => ({
  savedMaterial: {
    material: { isDeleted: false, ...publicVisibility(new Date()) },
  },
});
const paging = (query: SavedMaterialsQueryDto) => ({
  page: query.page ?? 1,
  limit: query.limit ?? 6,
});
const meta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

@Injectable()
export class MaterialCollectionsService {
  constructor(private readonly prisma: PrismaService) {}

  private write<T>(
    userId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockSavedOwner(tx, userId);
      return work(tx);
    });
  }

  private async owned(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
  ) {
    const row = await tx.materialCollection.findFirst({
      where: { id, userId },
      select: summarySelect,
    });
    if (!row) throw new NotFoundException('Colección no encontrada');
    return row;
  }

  async list(userId: string, query: SavedMaterialsQueryDto) {
    const { page, limit } = paging(query);
    return this.prisma.$transaction(async (tx) => {
      const [rows, total] = await Promise.all([
        tx.materialCollection.findMany({
          where: { userId },
          select: {
            ...summarySelect,
            _count: { select: { items: { where: available() } } },
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.materialCollection.count({ where: { userId } }),
      ]);
      return {
        data: rows.map(({ _count, ...row }) => ({
          ...row,
          resourceCount: _count.items,
        })),
        meta: meta(page, limit, total),
      };
    });
  }

  create(userId: string, name: string) {
    return this.write(userId, async (tx) => ({
      ...(await tx.materialCollection.create({
        data: { userId, name },
        select: summarySelect,
      })),
      resourceCount: 0,
    }));
  }

  rename(userId: string, id: string, name: string) {
    return this.write(userId, async (tx) => {
      await this.owned(tx, userId, id);
      return tx.materialCollection.update({
        where: { id },
        data: { name },
        select: summarySelect,
      });
    });
  }

  delete(userId: string, id: string) {
    return this.write(userId, async (tx) => {
      await this.owned(tx, userId, id);
      await tx.materialCollection.delete({ where: { id } });
      return { deleted: true };
    });
  }

  async detail(userId: string, id: string, query: SavedMaterialsQueryDto) {
    const { page, limit } = paging(query);
    return this.prisma.$transaction(async (tx) => {
      const collection = await this.owned(tx, userId, id);
      const where = { userId, collectionId: id, ...available() };
      const [rows, total] = await Promise.all([
        tx.materialCollectionItem.findMany({
          where,
          orderBy: [{ addedAt: 'desc' }, { materialId: 'asc' }],
          skip: (page - 1) * limit,
          take: limit,
          select: {
            savedMaterial: {
              select: {
                createdAt: true,
                material: {
                  select: {
                    id: true,
                    title: true,
                    resourceType: true,
                    academicYear: true,
                    subject: { select: { id: true, name: true, code: true } },
                    _count: { select: { helpfulness: true } },
                  },
                },
              },
            },
          },
        }),
        tx.materialCollectionItem.count({ where }),
      ]);
      return {
        collection: { ...collection, resourceCount: total },
        data: rows.map(
          ({
            savedMaterial: {
              createdAt,
              material: { _count, ...material },
            },
          }) => ({
            ...material,
            savedAt: createdAt,
            helpfulCount: _count.helpfulness,
          }),
        ),
        meta: meta(page, limit, total),
      };
    });
  }

  add(userId: string, id: string, materialId: string) {
    return this.write(userId, async (tx) => {
      await this.owned(tx, userId, id);
      const visible = await tx.$queryRaw<
        { id: string }[]
      >`SELECT m.id FROM materials m WHERE m.id=${materialId}::uuid AND NOT m.is_deleted AND ${publicVisibilitySql(new Date())} FOR SHARE`;
      if (!visible.length)
        throw new NotFoundException('Material no encontrado');
      await tx.savedMaterial.upsert({
        where: { userId_materialId: { userId, materialId } },
        create: { userId, materialId },
        update: {},
      });
      const result = await tx.materialCollectionItem.createMany({
        data: [{ userId, collectionId: id, materialId }],
        skipDuplicates: true,
      });
      if (result.count)
        await tx.materialCollection.update({
          where: { id },
          data: { updatedAt: new Date() },
        });
      return { added: true, isSaved: true };
    });
  }

  remove(userId: string, id: string, materialId: string) {
    return this.write(userId, async (tx) => {
      await this.owned(tx, userId, id);
      const result = await tx.materialCollectionItem.deleteMany({
        where: { userId, collectionId: id, materialId },
      });
      if (result.count)
        await tx.materialCollection.update({
          where: { id },
          data: { updatedAt: new Date() },
        });
      return { removed: true };
    });
  }
}
