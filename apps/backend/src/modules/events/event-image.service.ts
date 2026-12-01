import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as sharpModule from 'sharp';

import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';

const sharp = sharpModule.default ?? sharpModule;

/** Where flyers are written; `public/uploads/events` outside of tests. */
export const EVENT_IMAGE_ROOT = Symbol('EVENT_IMAGE_ROOT');
export const EVENT_IMAGE_PUBLIC_PATH = '/uploads/events';

export const MAX_EVENT_IMAGES = 3;
export const MAX_EVENT_IMAGE_BYTES = 5 * 1024 * 1024;
export const EVENT_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const EVENT_IMAGE_FORMAT_MESSAGE =
  'solo se aceptan imágenes JPG, PNG o WebP';

/** Larger images are refused before decoding: their pixels, not their bytes, cost memory. */
export const MAX_EVENT_IMAGE_PIXELS = 50_000_000;
const SHARP_OPTIONS = { limitInputPixels: MAX_EVENT_IMAGE_PIXELS };

const READABLE_FORMATS = new Set(['jpeg', 'png', 'webp']);
const WIDTH = 1080;
const HEIGHT = 1350;

/** A flyer already validated and rendered, not yet written. */
export type PreparedEventImage = {
  eventId: string;
  position: number;
  /** Public path, as stored in `event_images.path`. */
  path: string;
  data: Buffer;
};

export type StoredEventImage = { position: number; path: string };

/**
 * Flyers of an evento (openspec events/publishing «Flyers», design «Images»):
 * each upload becomes a 1080×1350 WebP under the upload root. Every image is
 * validated and rendered before anything is written, and the files and the
 * rows are written together or not at all.
 */
@Injectable()
export class EventImageService {
  private readonly logger = new Logger(EventImageService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(EVENT_IMAGE_ROOT) private readonly root: string,
  ) {}

  /** Reads and renders every upload; refuses the request if any one fails. */
  async prepare(
    eventId: string,
    files: Express.Multer.File[],
  ): Promise<PreparedEventImage[]> {
    const prepared: PreparedEventImage[] = [];
    for (const [position, file] of files.entries()) {
      const data = await this.render(file.buffer, position);
      const filename = `${position}-${randomBytes(8).toString('hex')}.webp`;
      prepared.push({
        eventId,
        position,
        path: `${EVENT_IMAGE_PUBLIC_PATH}/${eventId}/${filename}`,
        data,
      });
    }
    return prepared;
  }

  /**
   * Runs `persist` in a transaction that also writes `images`. A failed file
   * write rolls the transaction back, and a failed transaction removes the
   * files it wrote.
   */
  async saveWith<T>(
    images: PreparedEventImage[],
    persist: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await persist(tx);
        await this.writeAll(images);
        return result;
      });
    } catch (error) {
      await this.discard(images);
      throw error;
    }
  }

  /**
   * Replaces an evento's flyers; no files removes them all. The new files are
   * written first and the old ones deleted only once the rows point at the new
   * ones, so a failed edit never leaves the evento without its images. `persist`
   * runs in the same transaction as the rows.
   */
  async replace(
    eventId: string,
    files: Express.Multer.File[],
    persist?: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<StoredEventImage[]> {
    const images = await this.prepare(eventId, files);
    const stored = images.map(({ position, path }) => ({ position, path }));

    const old = await this.saveWith(images, async (tx) => {
      await persist?.(tx);
      // After `persist` took its locks, so a replacement committed meanwhile
      // has its files removed here rather than orphaned (design 7).
      const previous = await tx.eventImage.findMany({
        where: { eventId },
        select: { path: true },
      });
      await tx.eventImage.deleteMany({ where: { eventId } });
      await tx.eventImage.createMany({
        data: stored.map((image) => ({ eventId, ...image })),
      });
      return previous;
    });

    for (const { path: oldPath } of old) {
      await this.removeFile(this.diskPath(eventId, oldPath)).catch(
        (error: unknown) =>
          this.logger.warn(`No se pudo borrar ${oldPath}: ${String(error)}`),
      );
    }
    if (stored.length === 0) {
      await fs.rmdir(this.folder(eventId)).catch(() => undefined);
    }
    return stored;
  }

  protected async writeFile(file: string, data: Buffer) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, data, { flag: 'wx' });
  }

  protected async removeFile(file: string) {
    await fs.rm(file, { force: true });
  }

  private async render(buffer: Buffer, position: number) {
    const field = `images.${position}`;
    const unreadable = new BadRequestException([
      `${field}: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.`,
    ]);
    const tooLarge = new BadRequestException([
      `${field}: la imagen es demasiado grande. Subí una de hasta 50 megapíxeles.`,
    ]);
    // An empty buffer makes sharp throw synchronously, hence the deferred call.
    // Reading the header with the pixel limit already refuses a larger image.
    const metadata = await Promise.resolve()
      .then(() => sharp(buffer, SHARP_OPTIONS).metadata())
      .catch((error: unknown) => {
        if (error instanceof Error && /pixel limit/i.test(error.message)) {
          throw tooLarge;
        }
        return null;
      });
    if (!metadata) throw unreadable;
    if (!READABLE_FORMATS.has(metadata.format)) {
      throw new BadRequestException([
        `${field}: ${EVENT_IMAGE_FORMAT_MESSAGE}`,
      ]);
    }
    if (
      (metadata.width ?? 0) * (metadata.height ?? 0) >
      MAX_EVENT_IMAGE_PIXELS
    ) {
      throw tooLarge;
    }
    return sharp(buffer, SHARP_OPTIONS)
      .rotate()
      .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'centre' })
      .webp({ quality: 82 })
      .toBuffer()
      .catch(() => {
        throw unreadable;
      });
  }

  /** Writes every image; on a failure, removes the ones already written. */
  private async writeAll(images: PreparedEventImage[]) {
    const written: PreparedEventImage[] = [];
    try {
      for (const image of images) {
        await this.writeFile(
          this.diskPath(image.eventId, image.path),
          image.data,
        );
        written.push(image);
      }
    } catch (error) {
      await this.discard(written);
      throw error;
    }
  }

  /** Removes the files of `images`, and their folders once empty. */
  private async discard(images: PreparedEventImage[]) {
    for (const image of images) {
      await this.removeFile(this.diskPath(image.eventId, image.path)).catch(
        () => undefined,
      );
    }
    const folders = new Set(images.map((image) => this.folder(image.eventId)));
    for (const folder of folders) {
      await fs.rmdir(folder).catch(() => undefined);
    }
  }

  private folder(eventId: string) {
    return path.join(this.root, path.basename(eventId));
  }

  /** The file behind a stored public path, never outside the evento's folder. */
  private diskPath(eventId: string, publicPath: string) {
    return path.join(this.folder(eventId), path.posix.basename(publicPath));
  }
}
