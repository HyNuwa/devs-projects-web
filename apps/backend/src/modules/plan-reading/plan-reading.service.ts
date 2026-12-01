import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { decodeHtml, htmlToText } from './html-to-text';
import { PlanFetcher } from './plan-fetcher';
import { buildLines } from './plan-lines';
import {
  PlanModel,
  PlanModelCallBudget,
  type ModelOutput,
  type PlanModelInput,
} from './plan-model';
import { PlanReadingError } from './plan-reading.errors';
import { PlanReadingLimits } from './plan-reading.limits';
import type { FetchedPlan } from './safe-fetch';

/** Argentina has no daylight saving time: its day starts at 03:00 UTC. */
const ARGENTINA_OFFSET_MS = 3 * 3_600_000;

export type PlanReading = {
  text: string;
  notices: string[];
  sources: { url: string; kind: 'html' | 'pdf' }[];
};

/** `linked`: the plan a page pointed to, page or PDF. */
type Trace = { linked: string | null; sources: PlanReading['sources'] };
type Reservation = { id: string; createdAt: Date };
const RETRYABLE_FINALIZATION_ERRORS = new Set([
  'P1001',
  'P1002',
  'P1017',
  'P2024',
  'P2028',
  'P2034',
]);

function lockDailyLimit(tx: Prisma.TransactionClient) {
  return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('plan-reading:daily'))`;
}

export function startOfArgentinaDay(now: Date) {
  const local = new Date(now.getTime() - ARGENTINA_OFFSET_MS);
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) +
      ARGENTINA_OFFSET_MS,
  );
}

/**
 * Lectura del plan (openspec academic-structure/plan-reading): reads a
 * carrera en borrador's plan link and returns carga masiva text. It never
 * writes the catálogo; it only records the lectura in the history.
 */
@Injectable()
export class PlanReadingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fetcher: PlanFetcher,
    private readonly model: PlanModel,
    private readonly limits: PlanReadingLimits,
  ) {}

  async read(actorId: string, careerId: string): Promise<PlanReading> {
    const career = await this.prisma.career.findUnique({
      where: { id: careerId },
      select: {
        name: true,
        status: true,
        planUrl: true,
        faculty: {
          select: { name: true, university: { select: { name: true } } },
        },
      },
    });
    if (!career) throw new NotFoundException('Carrera no encontrada');
    if (career.status === 'PUBLISHED') {
      throw new ConflictException({
        code: 'CAREER_PUBLISHED',
        message: 'La lectura del plan es solo para carreras en borrador.',
      });
    }
    if (!career.planUrl) {
      throw new ConflictException({
        code: 'NO_PLAN_URL',
        message: 'Agregá el link al plan oficial de la carrera primero.',
      });
    }
    const planUrl = career.planUrl;
    const reservation = await this.reserveDailySlot();

    const trace: Trace = { linked: null, sources: [] };
    const record = (lines: number, notices: number, error: string | null) =>
      this.record(reservation, actorId, careerId, career.name, {
        url: planUrl,
        linked: trace.linked,
        model: this.model.name,
        lines,
        notices,
        error,
        durationMs: Date.now() - reservation.createdAt.getTime(),
      });
    const base = {
      career: career.name,
      faculty: career.faculty.name,
      university: career.faculty.university.name,
    };
    let result: ReturnType<typeof buildLines>;
    try {
      const output = await this.extract(planUrl, base, trace);
      result = buildLines(output.materias, output.notices);
      if (result.lines === 0) throw new PlanReadingError('PLAN_NOT_FOUND');
      if (trace.linked) {
        result.notices.unshift(
          `Leí el plan desde el enlace de la página: ${trace.linked}`,
        );
      }
    } catch (error) {
      // Every lectura is on record and counts for the daily limit, even one
      // that failed in a way nobody planned for (it still answers 500).
      const known = error instanceof PlanReadingError;
      await record(0, 0, known ? error.code : 'UNEXPECTED');
      throw known ? toHttp(error) : error;
    }
    const { text, lines, notices } = result;
    await record(lines, notices.length, null);
    return { text, notices, sources: trace.sources };
  }

  /**
   * Reads the link and, when it is a page without materias, at most one plan
   * it links to: a PDF or another page, whose own links are not offered.
   */
  private async extract(
    url: string,
    base: Omit<PlanModelInput, 'source'>,
    trace: Trace,
  ): Promise<ModelOutput> {
    const budget = new PlanModelCallBudget();
    const first = await this.fetch(url, trace);
    if (first.kind === 'pdf')
      return this.found(await this.readSource(first, base, budget));

    const { text, links } = htmlToText(
      decodeHtml(first.body, first.charset),
      first.url,
    );
    const output = await this.model.extract(
      { ...base, source: { kind: 'html', url: first.url, text, links } },
      budget,
    );
    if (output.materias.length > 0) return output;

    const link =
      output.planLinkIndex === null ? undefined : links[output.planLinkIndex];
    if (!link) throw new PlanReadingError('PLAN_NOT_FOUND');
    const linked = await this.fetch(link.url, trace);
    trace.linked = linked.url;
    return this.found(await this.readSource(linked, base, budget));
  }

  /** A PDF as is, or a page as text without links, so it ends the search. */
  private readSource(
    fetched: FetchedPlan,
    base: Omit<PlanModelInput, 'source'>,
    budget: PlanModelCallBudget,
  ) {
    if (fetched.kind === 'pdf') {
      return this.model.extract(
        {
          ...base,
          source: { kind: 'pdf', url: fetched.url, data: fetched.body },
        },
        budget,
      );
    }
    const { text } = htmlToText(
      decodeHtml(fetched.body, fetched.charset),
      fetched.url,
    );
    return this.model.extract(
      { ...base, source: { kind: 'html', url: fetched.url, text, links: [] } },
      budget,
    );
  }

  private async fetch(url: string, trace: Trace): Promise<FetchedPlan> {
    const fetched = await this.fetcher.fetch(url);
    trace.sources.push({ url: fetched.url, kind: fetched.kind });
    return fetched;
  }

  private found(output: ModelOutput) {
    if (output.materias.length === 0) {
      throw new PlanReadingError('PLAN_NOT_FOUND');
    }
    return output;
  }

  private reserveDailySlot(): Promise<Reservation> {
    return this.prisma.$transaction(
      async (tx) => {
        await lockDailyLimit(tx);
        const createdAt = new Date();
        const day = startOfArgentinaDay(createdAt);
        const completed = await tx.moderationEvent.count({
          where: { action: 'CATALOG_PLAN_READ', createdAt: { gte: day } },
        });
        const pending = await tx.planReadingReservation.count({
          where: { createdAt: { gte: day } },
        });
        if (completed + pending >= this.limits.daily) {
          throw toHttp(new PlanReadingError('DAILY_LIMIT'));
        }
        await tx.planReadingReservation.deleteMany({
          where: { createdAt: { lt: day } },
        });
        return tx.planReadingReservation.create({ data: { createdAt } });
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  private async record(
    reservation: Reservation,
    actorId: string,
    careerId: string,
    label: string,
    result: {
      url: string;
      linked: string | null;
      model: string;
      lines: number;
      notices: number;
      error: string | null;
      durationMs: number;
    },
  ) {
    const finalize = () =>
      this.prisma.$transaction(
        async (tx) => {
          await lockDailyLimit(tx);
          const id = reservation.id;
          const existing = await tx.moderationEvent.findUnique({
            where: { id },
            select: { id: true },
          });
          if (existing) return;
          await tx.moderationEvent.create({
            data: {
              id,
              actorId,
              action: 'CATALOG_PLAN_READ',
              createdAt: reservation.createdAt,
              metadata: {
                kind: 'CAREER',
                id: careerId,
                label,
                before: null,
                after: result,
              },
            },
          });
          await tx.planReadingReservation.deleteMany({ where: { id } });
        },
        { isolationLevel: 'ReadCommitted' },
      );
    try {
      await finalize();
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        !RETRYABLE_FINALIZATION_ERRORS.has(error.code)
      ) {
        throw error;
      }
      await finalize();
    }
  }
}

function toHttp(error: PlanReadingError) {
  const status =
    error.code === 'AI_QUOTA' || error.code === 'DAILY_LIMIT'
      ? HttpStatus.TOO_MANY_REQUESTS
      : HttpStatus.UNPROCESSABLE_ENTITY;
  return new HttpException(
    { code: error.code, message: error.message },
    status,
  );
}
