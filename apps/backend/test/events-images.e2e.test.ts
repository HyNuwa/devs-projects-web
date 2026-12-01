import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as sharpModule from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const sharp = sharpModule.default ?? sharpModule;

const UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'events');
const FIVE_MB = 5 * 1024 * 1024;

const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * 3_600_000).toISOString();

function validEvent(overrides: Record<string, unknown> = {}) {
  return {
    title: `Hackatón de flyers ${randomUUID().slice(0, 8)}`,
    description: 'Una hackatón de un día para armar proyectos en equipo.',
    category: 'COMPETITION',
    facultyId: FI_UNJU_FACULTY_ID,
    audience: 'UNIVERSITY',
    modality: 'IN_PERSON',
    place: 'Aula 15',
    dates: [{ startsAt: inDays(7) }],
    confirmed: true,
    ...overrides,
  };
}

type Upload = { buffer: Buffer; filename: string; contentType: string };

const solid = (background: string, width = 800, height = 600) =>
  sharp({ create: { width, height, channels: 3, background } });

const jpeg = async (color: string, width?: number, height?: number) => ({
  buffer: await solid(color, width, height).jpeg().toBuffer(),
  filename: 'flyer.jpg',
  contentType: 'image/jpeg',
});
const png = async (color: string, width?: number, height?: number) => ({
  buffer: await solid(color, width, height).png().toBuffer(),
  filename: 'flyer.png',
  contentType: 'image/png',
});
const webp = async (color: string) => ({
  buffer: await solid(color).webp().toBuffer(),
  filename: 'flyer.webp',
  contentType: 'image/webp',
});
const gif = async () => solid('orange').gif().toBuffer();

/** Random noise does not compress, so its PNG size is known in advance. */
async function noisePng(side: number): Promise<Upload> {
  const buffer = await sharp(randomBytes(side * side * 3), {
    raw: { width: side, height: side, channels: 3 },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  return { buffer, filename: 'flyer.png', contentType: 'image/png' };
}

/** Every file under the events upload root, as relative paths. */
async function storedFiles(dir = UPLOAD_ROOT, prefix = ''): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? storedFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`)
        : Promise.resolve([`${prefix}${entry.name}`]),
    ),
  );
  return nested.flat().sort();
}

const diskPath = (publicPath: string) =>
  path.join(UPLOAD_ROOT, publicPath.replace(/^\/uploads\/events\//, ''));

/**
 * A stored flyer opened from a buffer: sharp keeps files it opens by path
 * locked on Windows, and the cleanup could not delete them.
 */
const storedImage = async (publicPath: string) =>
  sharp(await readFile(diskPath(publicPath)));

/** Which of red, green and blue a stored flyer is made of. */
async function colorOf(publicPath: string) {
  const { dominant } = await (await storedImage(publicPath)).stats();
  const channels = { red: dominant.r, green: dominant.g, blue: dominant.b };
  return Object.entries(channels).sort(([, a], [, b]) => b - a)[0][0];
}

/**
 * Flyers of `POST /events` (openspec events/publishing «Flyers», design
 * «Images»). Multipart requests carry the evento as JSON in `payload` and up to
 * three `images` parts, in order.
 */
describe('POST /events with flyers (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const createdEventIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
  });

  afterEach(async () => {
    for (const id of createdEventIds.splice(0)) {
      await rm(path.join(UPLOAD_ROOT, id), { recursive: true, force: true });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  async function send(
    payload: unknown,
    images: Upload[] = [],
    {
      field = 'images',
      extraFields = {},
    }: { field?: string; extraFields?: Record<string, string> } = {},
  ) {
    const author: E2eUser = await createUser(prisma);
    const filesBefore = await storedFiles();
    let req = request(app.getHttpServer())
      .post('/api/v1/events')
      .set('Authorization', bearer(app, author));
    if (payload !== undefined) {
      req = req.field(
        'payload',
        typeof payload === 'string' ? payload : JSON.stringify(payload),
      );
    }
    for (const [name, value] of Object.entries(extraFields)) {
      req = req.field(name, value);
    }
    for (const image of images) {
      req = req.attach(field, image.buffer, {
        filename: image.filename,
        contentType: image.contentType,
      });
    }
    const response = await req;
    const events = await prisma.event.findMany({
      where: { authorId: author.id },
      select: { id: true },
    });
    createdEventIds.push(...events.map((e) => e.id));
    const imageRows = await prisma.eventImage.findMany({
      where: { event: { authorId: author.id } },
      orderBy: { position: 'asc' },
    });
    return { response, events, imageRows, filesBefore, author };
  }

  async function expectStored(payload: unknown, images: Upload[]) {
    const result = await send(payload, images);
    expect(result.response.status).toBe(201);
    expect(result.response.body).toMatchObject({
      outcome: 'PUBLISHED',
      event: { status: 'PUBLISHED' },
    });
    expect(result.events).toHaveLength(1);
    const [{ id }] = result.events;
    expect(result.imageRows.map((row) => row.position)).toEqual(
      images.map((_, position) => position),
    );
    for (const row of result.imageRows) {
      expect(row.eventId).toBe(id);
      expect(row.path).toMatch(
        new RegExp(`^/uploads/events/${id}/${row.position}-[0-9a-f]+\\.webp$`),
      );
      expect(await (await storedImage(row.path)).metadata()).toMatchObject({
        format: 'webp',
        width: 1080,
        height: 1350,
      });
    }
    expect(await storedFiles(path.join(UPLOAD_ROOT, id))).toEqual(
      result.imageRows.map((row) => path.posix.basename(row.path)).sort(),
    );
    expect(result.response.body.event.images).toEqual(
      result.imageRows.map(({ position, path }) => ({ position, path })),
    );
    return { ...result, eventId: id };
  }

  /** Refused, and nothing of the evento is stored: no rows and no files. */
  async function expectRefused(
    payload: unknown,
    images: Upload[],
    status: number,
    message: string,
    options?: Parameters<typeof send>[2],
  ) {
    const result = await send(payload, images, options);
    expect(result.response.status).toBe(status);
    expect(result.response.body.message).toEqual(
      expect.arrayContaining([message]),
    );
    expect(result.events).toEqual([]);
    expect(result.imageRows).toEqual([]);
    expect(await storedFiles()).toEqual(result.filesBefore);
    return result;
  }

  describe('Flyers', () => {
    it('stores three flyers as 1080×1350 WebP, in order, the first as the cover', async () => {
      const { imageRows, response } = await expectStored(validEvent(), [
        await jpeg('red'),
        await png('lime'),
        await webp('blue'),
      ]);

      expect(imageRows[0].position).toBe(0);
      expect(response.body.event.images[0]).toEqual({
        position: 0,
        path: imageRows[0].path,
      });
      expect(
        await Promise.all(imageRows.map((row) => colorOf(row.path))),
      ).toEqual(['red', 'green', 'blue']);
    });

    it('keeps the order it was sent in, whatever the format', async () => {
      const { imageRows } = await expectStored(validEvent(), [
        await webp('blue'),
        await jpeg('red'),
      ]);

      expect(
        await Promise.all(imageRows.map((row) => colorOf(row.path))),
      ).toEqual(['blue', 'red']);
    });

    it('crops a landscape image to fill the 4:5 frame, with no bands', async () => {
      const { imageRows } = await expectStored(validEvent(), [
        await png('red', 1600, 900),
      ]);

      const { channels } = await (await storedImage(imageRows[0].path)).stats();
      expect(channels[0].min).toBeGreaterThan(200);
      expect(channels[1].max).toBeLessThan(60);
      expect(channels[2].max).toBeLessThan(60);
    });

    it('accepts an image just under 5 MB', async () => {
      const big = await noisePng(1280);
      expect(big.buffer.length).toBeGreaterThan(4.5 * 1024 * 1024);
      expect(big.buffer.length).toBeLessThanOrEqual(FIVE_MB);

      await expectStored(validEvent(), [big]);
    });

    it('refuses a fourth image, saying the limit is 3', async () => {
      await expectRefused(
        validEvent(),
        [
          await png('red'),
          await png('lime'),
          await png('blue'),
          await png('red'),
        ],
        400,
        'images: podés subir hasta 3 imágenes',
      );
    });

    it('refuses an image over 5 MB', async () => {
      const tooBig = {
        buffer: Buffer.concat([
          (await png('red')).buffer,
          Buffer.alloc(FIVE_MB),
        ]),
        filename: 'flyer.png',
        contentType: 'image/png',
      };

      await expectRefused(
        validEvent(),
        [await png('lime'), tooBig],
        413,
        'images: cada imagen puede pesar hasta 5 MB',
      );
    });

    it.each([
      ['a GIF', 'flyer.gif', 'image/gif'],
      ['a PDF', 'flyer.pdf', 'application/pdf'],
      ['an SVG', 'flyer.svg', 'image/svg+xml'],
    ])(
      'refuses %s, saying which formats are accepted',
      async (_case, filename, contentType) => {
        const other = { buffer: await gif(), filename, contentType };

        await expectRefused(
          validEvent(),
          [await png('red'), other],
          400,
          'images: solo se aceptan imágenes JPG, PNG o WebP',
        );
      },
    );

    it('refuses an image over 50 megapixels, naming it, even when the file is small', async () => {
      const huge = {
        buffer: await solid('red', 7100, 7100)
          .png({ palette: true, compressionLevel: 9 })
          .toBuffer(),
        filename: 'flyer.png',
        contentType: 'image/png',
      };
      expect(huge.buffer.length).toBeLessThan(FIVE_MB);

      await expectRefused(
        validEvent(),
        [await jpeg('red'), huge],
        400,
        'images.1: la imagen es demasiado grande. Subí una de hasta 50 megapíxeles.',
      );
    });

    it('refuses a GIF sent as image/png, after reading it', async () => {
      const disguised = {
        buffer: await gif(),
        filename: 'flyer.png',
        contentType: 'image/png',
      };

      await expectRefused(
        validEvent(),
        [disguised],
        400,
        'images.0: solo se aceptan imágenes JPG, PNG o WebP',
      );
    });

    it('refuses a text file renamed flyer.png, saying the image could not be read', async () => {
      await expectRefused(
        validEvent(),
        [
          {
            buffer: Buffer.from('esto no es una imagen'),
            filename: 'flyer.png',
            contentType: 'image/png',
          },
        ],
        400,
        'images.0: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
      );
    });

    it('stores none of the valid images when a later one cannot be read', async () => {
      await expectRefused(
        validEvent(),
        [
          await jpeg('red'),
          await png('lime'),
          {
            buffer: Buffer.from('esto no es una imagen'),
            filename: 'flyer.png',
            contentType: 'image/png',
          },
        ],
        400,
        'images.2: no pudimos leer la imagen. Subí un archivo JPG, PNG o WebP.',
      );
    });

    it('stores no image when the evento itself is refused', async () => {
      await expectRefused(
        validEvent({ title: 'Tall' }),
        [await png('red')],
        400,
        'title must be longer than or equal to 5 characters',
      );
    });

    it('refuses a file sent under another name than images', async () => {
      await expectRefused(
        validEvent(),
        [await png('red')],
        400,
        'enviá el evento en la parte payload y las imágenes en las partes images',
        { field: 'flyer' },
      );
    });
  });

  describe('Transport', () => {
    it('refuses a payload that is not valid JSON', async () => {
      await expectRefused(
        '{"title": "Hackatón",',
        [await png('red')],
        400,
        'payload: enviá los datos del evento como un objeto JSON válido',
      );
    });

    it.each([
      ['a list', '[]'],
      ['a text', '"evento"'],
      ['null', 'null'],
    ])(
      'refuses a payload that is %s instead of an object',
      async (_case, payload) => {
        await expectRefused(
          payload,
          [],
          400,
          'payload: enviá los datos del evento como un objeto JSON válido',
        );
      },
    );

    it('refuses a multipart request without a payload', async () => {
      await expectRefused(
        undefined,
        [await png('red')],
        400,
        'payload: enviá los datos del evento como un objeto JSON válido',
      );
    });

    it('refuses fields sent outside the payload', async () => {
      await expectRefused(
        validEvent(),
        [],
        400,
        'enviá el evento en la parte payload y las imágenes en las partes images',
        { extraFields: { title: 'Otro título' } },
      );
    });

    it('validates the payload with its JSON types: confirmed as the text "true" is refused', async () => {
      await expectRefused(
        validEvent({ confirmed: 'true' }),
        [await png('red')],
        400,
        'confirmed: confirmá que es un evento real y relacionado con la vida universitaria',
      );
    });

    it('keeps confirmed a real boolean in the payload', async () => {
      await expectStored(validEvent({ confirmed: true, isFree: true }), [
        await png('red'),
      ]);
    });
  });
});
