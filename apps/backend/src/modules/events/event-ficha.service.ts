import { Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';

import { PrismaService } from '../../prisma/prisma.service';
import { isPubliclyVisible } from '../moderation/visibility';
import { isUpcomingFecha } from './event-rules';
import type { SessionUser } from './optional-session.guard';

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
    const isAuthor = !!event && viewer?.id === event.authorId;
    if (
      !event ||
      (!isAuthor &&
        !isPubliclyVisible(
          { publicationStatus: event.status, hiddenAt: event.hiddenAt },
          now,
        ))
    ) {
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
      organizer: event.author,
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
