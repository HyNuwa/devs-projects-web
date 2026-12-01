import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as sharpModule from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaService } from '../../prisma/prisma.service';
import { EventImageService } from './event-image.service';

const sharp = sharpModule.default ?? sharpModule;

type Row = { id: string; eventId: string; position: number; path: string };

/**
 * An in-memory stand-in for the `eventImage` table. A transaction restores the
 * rows when its callback throws, or when `failCommit` makes the commit fail.
 */
function fakePrisma(initial: Row[] = []) {
  const state = { rows: [...initial], failCommit: false };
  const byEvent = (eventId: string) =>
    state.rows
      .filter((row) => row.eventId === eventId)
      .sort((a, b) => a.position - b.position);
  const client = {
    eventImage: {
      findMany: async ({ where }: { where: { eventId: string } }) =>
        byEvent(where.eventId),
      deleteMany: async ({ where }: { where: { eventId: string } }) => {
        const before = state.rows.length;
        state.rows = state.rows.filter((row) => row.eventId !== where.eventId);
        return { count: before - state.rows.length };
      },
      createMany: async ({ data }: { data: Omit<Row, 'id'>[] }) => {
        state.rows.push(...data.map((row) => ({ id: randomUUID(), ...row })));
        return { count: data.length };
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const snapshot = [...state.rows];
      try {
        const result = await fn(client);
        if (state.failCommit) throw new Error('commit failed');
        return result;
      } catch (error) {
        state.rows = snapshot;
        throw error;
      }
    },
  };
  return { prisma: client as unknown as PrismaService, state };
}

/** Records every disk write and delete, and can fail the n-th write. */
class RecordingImages extends EventImageService {
  readonly calls: string[] = [];
  failWriteAt: number | null = null;
  private writes = 0;

  protected override async writeFile(file: string, data: Buffer) {
    this.writes += 1;
    if (this.writes === this.failWriteAt) throw new Error('disk full');
    await super.writeFile(file, data);
    this.calls.push(`write ${path.basename(file)}`);
  }

  protected override async removeFile(file: string) {
    this.calls.push(`remove ${path.basename(file)}`);
    await super.removeFile(file);
  }
}

const image = (background: string, width = 800, height = 600) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer();

const upload = (buffer: Buffer, originalname = 'flyer.png') =>
  ({
    buffer,
    originalname,
    mimetype: 'image/png',
    size: buffer.length,
  }) as Express.Multer.File;

/** Every file under `dir`, as sorted `/`-separated relative paths. */
async function filesUnder(dir: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? filesUnder(path.join(dir, entry.name), `${prefix}${entry.name}/`)
        : Promise.resolve([`${prefix}${entry.name}`]),
    ),
  );
  return nested.flat().sort();
}

const publicPath = (eventId: string, filename: string) =>
  `/uploads/events/${eventId}/${filename}`;

describe('EventImageService', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'event-images-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('works on an upload root outside the repository', () => {
    const repo = path.resolve(process.cwd(), '..', '..');
    expect(path.relative(repo, root).startsWith('..')).toBe(true);
  });

  describe('prepare', () => {
    it('turns each upload into a 1080×1350 WebP named after its position', async () => {
      const { prisma } = fakePrisma();
      const images = new EventImageService(prisma, root);
      const eventId = randomUUID();

      const prepared = await images.prepare(eventId, [
        upload(await image('red', 1600, 900)),
        upload(await image('blue', 300, 900)),
      ]);

      expect(prepared.map((p) => p.position)).toEqual([0, 1]);
      for (const [position, p] of prepared.entries()) {
        expect(p.path).toMatch(
          new RegExp(
            `^/uploads/events/${eventId}/${position}-[0-9a-f]+\\.webp$`,
          ),
        );
        const meta = await sharp(p.data).metadata();
        expect(meta).toMatchObject({
          format: 'webp',
          width: 1080,
          height: 1350,
        });
      }
      expect(await filesUnder(root)).toEqual([]);
    });

    it('refuses an image over 50 megapixels before rendering it, naming it', async () => {
      const { prisma } = fakePrisma();
      const images = new EventImageService(prisma, root);
      const huge = await sharp({
        create: { width: 7100, height: 7100, channels: 3, background: 'red' },
      })
        .png({ palette: true, compressionLevel: 9 })
        .toBuffer();

      const refusal = images.prepare(randomUUID(), [
        upload(await image('red')),
        upload(huge),
      ]);

      await expect(refusal).rejects.toMatchObject({
        response: {
          message: [
            'images.1: la imagen es demasiado grande. Subí una de hasta 50 megapíxeles.',
          ],
        },
      });
      expect(await filesUnder(root)).toEqual([]);
    });

    it('accepts an image of exactly 50 megapixels', async () => {
      const { prisma } = fakePrisma();
      const images = new EventImageService(prisma, root);
      const atLimit = await sharp({
        create: {
          width: 10_000,
          height: 5_000,
          channels: 3,
          background: 'red',
        },
      })
        .png({ palette: true, compressionLevel: 9 })
        .toBuffer();

      const [prepared] = await images.prepare(randomUUID(), [upload(atLimit)]);

      expect(await sharp(prepared.data).metadata()).toMatchObject({
        width: 1080,
        height: 1350,
      });
    });

    it('refuses a file that cannot be read as an image, naming it', async () => {
      const { prisma } = fakePrisma();
      const images = new EventImageService(prisma, root);

      const refusal = images.prepare(randomUUID(), [
        upload(await image('red')),
        upload(Buffer.from('esto no es una imagen'), 'flyer.png'),
      ]);

      await expect(refusal).rejects.toBeInstanceOf(BadRequestException);
      await expect(refusal).rejects.toMatchObject({
        response: {
          message: [
            'images.1: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
          ],
        },
      });
      expect(await filesUnder(root)).toEqual([]);
    });
  });

  describe('saveWith', () => {
    it('keeps the database write and the files when both succeed', async () => {
      const { prisma, state } = fakePrisma();
      const images = new RecordingImages(prisma, root);
      const eventId = randomUUID();
      const prepared = await images.prepare(eventId, [
        upload(await image('red')),
        upload(await image('green')),
      ]);

      await images.saveWith(prepared, (tx) =>
        tx.eventImage.createMany({
          data: prepared.map(({ position, path }) => ({
            eventId,
            position,
            path,
          })),
        }),
      );

      expect(state.rows.map((row) => row.path)).toEqual(
        prepared.map((p) => p.path),
      );
      expect(await filesUnder(root)).toEqual(
        prepared.map((p) => p.path.replace('/uploads/events/', '')).sort(),
      );
    });

    it('rolls back the database write when a file write fails, and removes the files already written', async () => {
      const { prisma, state } = fakePrisma();
      const images = new RecordingImages(prisma, root);
      images.failWriteAt = 2;
      const eventId = randomUUID();
      const prepared = await images.prepare(eventId, [
        upload(await image('red')),
        upload(await image('green')),
      ]);

      await expect(
        images.saveWith(prepared, (tx) =>
          tx.eventImage.createMany({
            data: prepared.map(({ position, path }) => ({
              eventId,
              position,
              path,
            })),
          }),
        ),
      ).rejects.toThrow('disk full');

      expect(state.rows).toEqual([]);
      expect(images.calls[0]).toMatch(/^write 0-/);
      expect(await filesUnder(root)).toEqual([]);
      expect(await readdir(root)).toEqual([]);
    });

    it('removes the written files when the database write fails after them', async () => {
      const { prisma, state } = fakePrisma();
      state.failCommit = true;
      const images = new RecordingImages(prisma, root);
      const eventId = randomUUID();
      const prepared = await images.prepare(eventId, [
        upload(await image('red')),
      ]);

      await expect(
        images.saveWith(prepared, (tx) =>
          tx.eventImage.createMany({
            data: prepared.map(({ position, path }) => ({
              eventId,
              position,
              path,
            })),
          }),
        ),
      ).rejects.toThrow('commit failed');

      expect(state.rows).toEqual([]);
      expect(images.calls).toEqual([
        expect.stringMatching(/^write 0-/),
        expect.stringMatching(/^remove 0-/),
      ]);
      expect(await readdir(root)).toEqual([]);
    });
  });

  describe('replace', () => {
    /** An evento with two stored flyers, on disk and in the table. */
    async function eventWithImages() {
      const eventId = randomUUID();
      const names = ['0-old.webp', '1-old.webp'];
      await mkdir(path.join(root, eventId), { recursive: true });
      for (const name of names) {
        await writeFile(path.join(root, eventId, name), 'old flyer');
      }
      const rows = names.map((name, position) => ({
        id: randomUUID(),
        eventId,
        position,
        path: publicPath(eventId, name),
      }));
      return { eventId, rows, oldFiles: names.map((n) => `${eventId}/${n}`) };
    }

    it('writes every new file before deleting the old ones, and swaps the rows', async () => {
      const { eventId, rows } = await eventWithImages();
      const { prisma, state } = fakePrisma(rows);
      const images = new RecordingImages(prisma, root);

      const stored = await images.replace(eventId, [
        upload(await image('red')),
        upload(await image('green')),
        upload(await image('blue')),
      ]);

      expect(stored.map((s) => s.position)).toEqual([0, 1, 2]);
      expect(images.calls).toEqual([
        expect.stringMatching(/^write 0-[0-9a-f]+\.webp$/),
        expect.stringMatching(/^write 1-[0-9a-f]+\.webp$/),
        expect.stringMatching(/^write 2-[0-9a-f]+\.webp$/),
        'remove 0-old.webp',
        'remove 1-old.webp',
      ]);
      expect(
        state.rows.map(({ position, path }) => ({ position, path })),
      ).toEqual(stored);
      expect(await filesUnder(root)).toEqual(
        stored.map((s) => s.path.replace('/uploads/events/', '')).sort(),
      );
    });

    it('deletes the files the rows held once persist ran, not the ones read before it', async () => {
      const { eventId, rows } = await eventWithImages();
      const { prisma, state } = fakePrisma(rows);
      const images = new RecordingImages(prisma, root);

      // A replacement committed while this one waited for its locks.
      const stored = await images.replace(
        eventId,
        [upload(await image('red'))],
        async (tx) => {
          for (const row of rows) {
            await rm(path.join(root, eventId, path.posix.basename(row.path)));
          }
          await writeFile(path.join(root, eventId, '0-other.webp'), 'other');
          const client = tx as unknown as {
            eventImage: Pick<PrismaService['eventImage'], 'deleteMany'>;
          };
          await client.eventImage.deleteMany({ where: { eventId } });
          state.rows.push({
            id: randomUUID(),
            eventId,
            position: 0,
            path: publicPath(eventId, '0-other.webp'),
          });
        },
      );

      expect(
        state.rows.map(({ position, path }) => ({ position, path })),
      ).toEqual(stored);
      expect(await filesUnder(root)).toEqual(
        stored.map((s) => s.path.replace('/uploads/events/', '')),
      );
    });

    it('keeps the old files and rows when writing a new file fails', async () => {
      const { eventId, rows, oldFiles } = await eventWithImages();
      const { prisma, state } = fakePrisma(rows);
      const images = new RecordingImages(prisma, root);
      images.failWriteAt = 2;

      await expect(
        images.replace(eventId, [
          upload(await image('red')),
          upload(await image('green')),
        ]),
      ).rejects.toThrow('disk full');

      expect(state.rows).toEqual(rows);
      expect(await filesUnder(root)).toEqual(oldFiles);
      expect(images.calls.some((c) => c.includes('old'))).toBe(false);
    });

    it('keeps the old files and rows, and removes the new files, when the database write fails', async () => {
      const { eventId, rows, oldFiles } = await eventWithImages();
      const { prisma, state } = fakePrisma(rows);
      state.failCommit = true;
      const images = new RecordingImages(prisma, root);

      await expect(
        images.replace(eventId, [upload(await image('red'))]),
      ).rejects.toThrow('commit failed');

      expect(state.rows).toEqual(rows);
      expect(await filesUnder(root)).toEqual(oldFiles);
    });

    it('refuses an unreadable new file before writing anything', async () => {
      const { eventId, rows, oldFiles } = await eventWithImages();
      const { prisma, state } = fakePrisma(rows);
      const images = new RecordingImages(prisma, root);

      await expect(
        images.replace(eventId, [
          upload(await image('red')),
          upload(Buffer.from('not an image')),
        ]),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(images.calls).toEqual([]);
      expect(state.rows).toEqual(rows);
      expect(await filesUnder(root)).toEqual(oldFiles);
    });
  });
});
