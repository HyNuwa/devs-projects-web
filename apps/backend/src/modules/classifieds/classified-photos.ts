import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Request } from 'express';
import * as sharpModule from 'sharp';
import { EMPTY } from 'rxjs';

const sharp = sharpModule.default ?? sharpModule;
const MAX_IMAGES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const Upload = FilesInterceptor('images', MAX_IMAGES, {
  limits: {
    fileSize: MAX_BYTES,
    files: MAX_IMAGES,
    fields: 1,
    fieldSize: 16_384,
  },
});

function imageError(error: unknown, invalid: BadRequestException): never {
  if (
    error instanceof Error &&
    (/^Input buffer (?:has corrupt header:|contains unsupported image format$)/.test(
      error.message,
    ) ||
      /^(?:VipsJpeg: (?:premature end of JPEG image|JPEG datastream contains no image|(?:corrupt|invalid) JPEG data)|vipspng: libpng read error|webp: unable to (?:parse image|read pixels))/im.test(
        error.message,
      ))
  ) {
    throw invalid;
  }
  throw error;
}

@Injectable()
export class ClassifiedUpload implements NestInterceptor {
  private readonly upload = new Upload();

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.is('multipart/form-data')) return next.handle();
    try {
      await this.upload.intercept(context, { handle: () => EMPTY });
    } catch (error) {
      if (error instanceof PayloadTooLargeException) {
        throw new PayloadTooLargeException('Cada foto puede pesar hasta 5 MB.');
      }
      throw new BadRequestException('Enviá un aviso y hasta cinco fotos.');
    }
    try {
      if (typeof request.body?.payload !== 'string') throw new Error();
      request.body = JSON.parse(request.body.payload);
    } catch {
      throw new BadRequestException('Enviá los datos del aviso como JSON.');
    }
    return next.handle();
  }
}

@Injectable()
export class ClassifiedPhotos {
  private readonly root = resolve(
    process.env.CLASSIFIEDS_PHOTO_ROOT ?? 'private-uploads/classifieds',
  );

  async prepare(files: Pick<Express.Multer.File, 'buffer'>[]) {
    return Promise.all(
      files.map(async (file, position) => {
        const invalid = new BadRequestException(
          `La foto ${position + 1} no es un JPG, PNG o WebP válido.`,
        );
        if (!file.buffer.length) throw invalid;
        const image = sharp(file.buffer, { limitInputPixels: 24_000_000 });
        const { format } = await image
          .metadata()
          .catch((error: unknown) => imageError(error, invalid));
        if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw invalid;
        const bytes = await image
          .rotate()
          .resize({
            width: 1200,
            height: 1200,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp()
          .toBuffer()
          .catch((error: unknown) => imageError(error, invalid));
        return { position, storageKey: `${randomUUID()}.webp`, bytes };
      }),
    );
  }

  async persist(photos: Awaited<ReturnType<ClassifiedPhotos['prepare']>>) {
    if (photos.length > 0)
      await mkdir(this.root, { recursive: true, mode: 0o700 });
    for (const { storageKey, bytes } of photos) {
      await writeFile(resolve(this.root, storageKey), bytes, {
        mode: 0o600,
        flag: 'wx',
      });
    }
    return photos.map(({ position, storageKey }) => ({ position, storageKey }));
  }

  async remove(photos: { storageKey: string }[]) {
    await Promise.allSettled(
      photos.map(({ storageKey }) =>
        rm(resolve(this.root, storageKey), { force: true }),
      ),
    );
  }

  async read(storageKey: string) {
    if (!/^[a-f0-9-]{36}\.webp$/.test(storageKey))
      throw new NotFoundException();
    return readFile(resolve(this.root, storageKey)).catch(() => {
      throw new NotFoundException('Foto no disponible.');
    });
  }
}
