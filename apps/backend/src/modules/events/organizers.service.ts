import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { OrganizationStatus, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { narrow, scopeOf } from '../moderation/scope';
import type { Actor } from '../moderation/sanctions.service';

const summary = {
  id: true,
  name: true,
  facultyId: true,
  status: true,
  reason: true,
  createdAt: true,
  decidedAt: true,
} as const;

const members = {
  select: { user: { select: { id: true, username: true } } },
  orderBy: { user: { username: 'asc' } },
} as const;

const decisions = {
  approve: {
    from: 'PENDING',
    status: 'VERIFIED',
    action: 'ORGANIZATION_APPROVED',
  },
  reject: {
    from: 'PENDING',
    status: 'REJECTED',
    action: 'ORGANIZATION_REJECTED',
  },
  revoke: {
    from: 'VERIFIED',
    status: 'REVOKED',
    action: 'ORGANIZATION_REVOKED',
  },
} as const;

export type OrganizerDecision = keyof typeof decisions;

export async function lockOrganizer(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM organizations WHERE id = ${id}::uuid FOR UPDATE`;
  if (!rows.length) throw new NotFoundException('No encontramos la agrupación');
  return tx.organization.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      name: true,
      status: true,
      responsibleId: true,
      facultyId: true,
    },
  });
}

export async function assertCanPublishFor(
  tx: Prisma.TransactionClient,
  id: string,
  userId: string,
) {
  const organizer = await lockOrganizer(tx, id);
  if (
    organizer.status !== 'VERIFIED' ||
    (organizer.responsibleId !== userId &&
      !(await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: id, userId } },
        select: { userId: true },
      })))
  ) {
    throw new ForbiddenException(
      'No podés publicar en nombre de esta agrupación',
    );
  }
}

@Injectable()
export class OrganizersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    responsibleId: string,
    data: { name: string; facultyId: string; contact: string },
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { id: data.facultyId },
      select: { id: true },
    });
    if (!faculty) throw new BadRequestException('No encontramos la facultad');
    let social = false;
    try {
      const url = new URL(data.contact);
      social =
        url.protocol === 'https:' &&
        url.hostname.includes('.') &&
        url.pathname !== '/' &&
        !url.username &&
        !url.password;
    } catch {
      // The contact may be an email instead.
    }
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact);
    if (!email && !social) {
      throw new BadRequestException(
        'Ingresá un correo institucional o un enlace HTTPS al perfil oficial',
      );
    }
    return this.prisma.organization.create({
      data: { ...data, responsibleId },
      select: { ...summary, contact: true },
    });
  }

  mine(responsibleId: string) {
    return this.prisma.organization.findMany({
      where: { responsibleId },
      select: { ...summary, contact: true, members },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  eligible(userId: string) {
    return this.prisma.organization.findMany({
      where: {
        status: 'VERIFIED',
        OR: [{ responsibleId: userId }, { members: { some: { userId } } }],
      },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async staff(
    viewer: Actor,
    { status, facultyId }: { status?: OrganizationStatus; facultyId?: string },
  ) {
    const scope = await scopeOf(this.prisma, viewer);
    const faculties = narrow(scope, facultyId);
    return this.prisma.organization.findMany({
      where: {
        status: scope === 'ALL' ? status : 'VERIFIED',
        ...(faculties === 'ALL' ? {} : { facultyId: { in: faculties } }),
      },
      select: {
        ...summary,
        contact: scope === 'ALL',
        reason: scope === 'ALL',
        members,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  decide(
    id: string,
    actorId: string,
    decision: OrganizerDecision,
    reason: string,
  ) {
    const { from, status, action } = decisions[decision];
    return this.prisma.$transaction(async (tx) => {
      const organization = await lockOrganizer(tx, id);
      if (organization.status !== from) {
        throw new ConflictException('La verificación de la agrupación cambió');
      }
      const result = await tx.organization.update({
        where: { id },
        data: { status, reason, decidedAt: new Date() },
        select: summary,
      });
      await tx.moderationEvent.create({
        data: {
          organizationId: id,
          action,
          actorId,
          reason,
          metadata: { label: organization.name },
        },
      });
      return result;
    });
  }

  addMember(id: string, responsibleId: string, username: string) {
    return this.prisma.$transaction(async (tx) => {
      const organization = await this.ownedVerified(tx, id, responsibleId);
      const user = await tx.user.findUnique({
        where: { username },
        select: { id: true, username: true },
      });
      if (!user) throw new NotFoundException('No encontramos esa cuenta');
      if (user.id === organization.responsibleId) {
        throw new ConflictException('La cuenta responsable ya puede publicar');
      }
      await tx.organizationMember.createMany({
        data: { organizationId: id, userId: user.id },
        skipDuplicates: true,
      });
      return { user };
    });
  }

  removeMember(id: string, responsibleId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.ownedVerified(tx, id, responsibleId);
      await tx.organizationMember.deleteMany({
        where: { organizationId: id, userId },
      });
    });
  }

  staffRemove(id: string, actor: Actor, userId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const organization = await lockOrganizer(tx, id);
      const scope = await scopeOf(tx, actor);
      if (scope !== 'ALL' && !scope.includes(organization.facultyId)) {
        throw new NotFoundException('No encontramos la agrupación');
      }
      if (organization.status !== 'VERIFIED') {
        throw new ConflictException('La agrupación no está verificada');
      }
      const { count } = await tx.organizationMember.deleteMany({
        where: { organizationId: id, userId },
      });
      if (count) {
        await tx.moderationEvent.create({
          data: {
            action: 'ORGANIZATION_MEMBER_REMOVED',
            actorId: actor.id,
            organizationId: id,
            targetUserId: userId,
            reason,
            metadata: { label: organization.name },
          },
        });
      }
      return { removed: count > 0 };
    });
  }

  private async ownedVerified(
    tx: Prisma.TransactionClient,
    id: string,
    responsibleId: string,
  ) {
    const organization = await lockOrganizer(tx, id);
    if (organization.responsibleId !== responsibleId) {
      throw new NotFoundException('No encontramos la agrupación');
    }
    if (organization.status !== 'VERIFIED') {
      throw new ConflictException('La agrupación no está verificada');
    }
    return organization;
  }
}
