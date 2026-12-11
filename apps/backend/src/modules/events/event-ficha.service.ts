import { tagSelect } from '../../common/tags/publication-tags';
import { Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';

import { PrismaService } from '../../prisma/prisma.service';
import { isPubliclyVisible, publicVisibility } from '../moderation/visibility';
import { isUpcomingFecha, jujuyMonth, jujuyMonthRange } from './event-rules';
import type { SessionUser } from './optional-session.guard';
import { lockOrganizer } from './organizers.service';

/** The signed author, as every signed contribution exposes it: never the email. */
const organizerSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} as const;

const fechaSelect = { id: true, startsAt: true, endsAt: true } as const;

/**
 * The ficha of an evento (openspec events/discovery «Ficha of an evento»). A
 * public evento answers to anyone; any other only to its author, and a deleted
 * one to no one. It reads and never writes.
 */
@Injectable()
export class EventFichaService {
  constructor(private readonly prisma: PrismaService) {}

  async ficha(
    viewer: SessionUser | null,
    id: string,
    dateId?: string,
    now = new Date(),
  ) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        authorId: true,
        title: true,
        category: true,
        isFree: true,
        priceNote: true,
        description: true,
        tags: tagSelect,
        modality: true,
        place: true,
        onlineUrl: true,
        registrationUrl: true,
        capacity: true,
        interestCount: true,
        status: true,
        reviewReason: true,
        hiddenAt: true,
        faculty: {
          select: {
            id: true,
            name: true,
            shortName: true,
            university: { select: { name: true } },
          },
        },
        author: { select: organizerSelect },
        organization: { select: { id: true, name: true, status: true } },
        images: {
          select: { position: true, path: true },
          orderBy: { position: 'asc' },
        },
        dates: {
          select: fechaSelect,
          orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
    if (!event) throw new NotFoundException('Evento no encontrado');
    const isAuthor = viewer?.id === event.authorId;
    const isPublic = isPubliclyVisible(
      { publicationStatus: event.status, hiddenAt: event.hiddenAt },
      now,
    );
    if (!isAuthor && !isPublic) {
      throw new NotFoundException('Evento no encontrado');
    }

    const upcoming = event.dates.filter((date) => isUpcomingFecha(date, now));
    const wanted = isUUID(dateId) ? dateId : null;
    const selectedDate =
      upcoming.find((date) => date.id === wanted) ?? upcoming[0] ?? null;
    const { university, ...faculty } = event.faculty;
    const isPast = upcoming.length === 0;

    return {
      id: event.id,
      title: event.title,
      category: event.category,
      isFree: event.isFree,
      priceNote: event.priceNote,
      faculty: { ...faculty, universityName: university.name },
      description: event.description,
      ...(event.tags.length && (isAuthor || event.status === 'PUBLISHED')
        ? { tags: event.tags }
        : {}),
      organizer: event.author,
      ...(event.organization?.status === 'VERIFIED'
        ? {
            backing: await this.backing(event.organization, viewer?.id, now),
            ...(!isPublic ? { organizerFollowUnavailable: true as const } : {}),
          }
        : {}),
      modality: event.modality,
      place: event.modality === 'VIRTUAL' ? null : event.place,
      onlineUrl: event.onlineUrl,
      registrationUrl: event.registrationUrl,
      capacity: event.capacity,
      interestCount: event.interestCount,
      images: event.images,
      selectedDate,
      otherDates: upcoming.filter((date) => date !== selectedDate),
      isPast,
      lastDate: isPast ? (event.dates.at(-1) ?? null) : null,
      viewer: viewer
        ? await this.viewerState(viewer.id, event.id, isAuthor)
        : null,
      ...(isAuthor
        ? { status: event.status, reviewReason: event.reviewReason }
        : {}),
    };
  }

  async follow(
    userId: string,
    eventId: string,
    following: boolean,
    now = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId, deletedAt: null },
        select: { organizationId: true },
      });
      if (!event?.organizationId)
        throw new NotFoundException('Organizador no encontrado');
      const { id, status } = await lockOrganizer(tx, event.organizationId);
      const visible = await tx.event.findUnique({
        where: { id: eventId, deletedAt: null },
        select: { status: true, hiddenAt: true },
      });
      if (
        status !== 'VERIFIED' ||
        !visible ||
        !isPubliclyVisible(
          { publicationStatus: visible.status, hiddenAt: visible.hiddenAt },
          now,
        )
      ) {
        throw new NotFoundException('Organizador no encontrado');
      }
      const key = { organizationId: id, userId };
      if (following) {
        await tx.organizationFollow.createMany({
          data: key,
          skipDuplicates: true,
        });
      } else {
        await tx.organizationFollow.deleteMany({ where: key });
      }
      return { following };
    });
  }

  private async backing(
    { id, name }: { id: string; name: string },
    viewerId: string | undefined,
    now: Date,
  ) {
    const { year } = jujuyMonth(now);
    const { OR } = publicVisibility(now);
    const [eventCount, followerCount, followed] = await Promise.all([
      this.prisma.event.count({
        where: {
          organizationId: id,
          deletedAt: null,
          OR: OR.map(({ publicationStatus: status, ...rest }) => ({
            ...rest,
            status,
          })),
          dates: {
            some: {
              startsAt: {
                gte: jujuyMonthRange({ year, month: 1 }).from,
                lt: jujuyMonthRange({ year: year + 1, month: 1 }).from,
              },
            },
          },
        },
      }),
      this.prisma.organizationFollow.count({ where: { organizationId: id } }),
      viewerId
        ? this.prisma.organizationFollow.findUnique({
            where: {
              organizationId_userId: { organizationId: id, userId: viewerId },
            },
            select: { userId: true },
          })
        : null,
    ]);
    return { id, name, eventCount, followerCount, following: !!followed };
  }

  private async viewerState(
    userId: string,
    eventId: string,
    isAuthor: boolean,
  ) {
    const key = { eventId_userId: { eventId, userId } };
    const [interest, save] = await Promise.all([
      this.prisma.eventInterest.findUnique({
        where: key,
        select: { userId: true },
      }),
      this.prisma.eventSave.findUnique({
        where: key,
        select: { userId: true },
      }),
    ]);
    return { isAuthor, interested: !!interest, saved: !!save };
  }
}
