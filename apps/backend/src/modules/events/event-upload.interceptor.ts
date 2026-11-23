import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Injectable,
  type NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import type { Request } from 'express';
import { EMPTY, type Observable } from 'rxjs';

import {
  EVENT_IMAGE_FORMAT_MESSAGE,
  EVENT_IMAGE_MIME_TYPES,
  MAX_EVENT_IMAGE_BYTES,
  MAX_EVENT_IMAGES,
} from './event-image.service';

const PARTS_MESSAGE =
  'enviá el evento en la parte payload y las imágenes en las partes images';
const PAYLOAD_MESSAGE =
  'payload: enviá los datos del evento como un objeto JSON válido';
const COUNT_MESSAGE = `images: podés subir hasta ${MAX_EVENT_IMAGES} imágenes`;
const SIZE_MESSAGE = 'images: cada imagen puede pesar hasta 5 MB';

const eventImageUploadOptions: MulterOptions = {
  fileFilter: (_req, file, cb) => {
    if (EVENT_IMAGE_MIME_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(
      new BadRequestException([`images: ${EVENT_IMAGE_FORMAT_MESSAGE}`]),
      false,
    );
  },
  limits: { fileSize: MAX_EVENT_IMAGE_BYTES, files: MAX_EVENT_IMAGES },
};

const ImagesInterceptor = FilesInterceptor(
  'images',
  MAX_EVENT_IMAGES,
  eventImageUploadOptions,
);

/**
 * Nest turns multer's errors into English HttpExceptions; these are the ones a
 * flyer upload can hit (multer's messages: 'Too many files', 'Unexpected field').
 */
function uploadRefusal(error: unknown) {
  if (error instanceof PayloadTooLargeException) {
    return new PayloadTooLargeException([SIZE_MESSAGE]);
  }
  if (!(error instanceof HttpException)) return error;
  if (
    error.message === 'Too many files' ||
    error.message === 'Unexpected field - images'
  ) {
    return new BadRequestException([COUNT_MESSAGE]);
  }
  if (error.message.startsWith('Unexpected field')) {
    return new BadRequestException([PARTS_MESSAGE]);
  }
  return error;
}

/** The evento from the `payload` part, so the DTO validates its JSON types. */
function readPayload(body: Record<string, unknown> | undefined) {
  const { payload, ...others } = { ...body };
  if (Object.keys(others).length > 0) {
    throw new BadRequestException([PARTS_MESSAGE]);
  }
  if (typeof payload !== 'string') {
    throw new BadRequestException([PAYLOAD_MESSAGE]);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new BadRequestException([PAYLOAD_MESSAGE]);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new BadRequestException([PAYLOAD_MESSAGE]);
  }
  return parsed;
}

/**
 * The transport of `POST /events` and `PATCH /events/:id` (design «Images»): `application/json` passes
 * through; `multipart/form-data` carries the evento as JSON in a `payload` part
 * and up to 3 `images` parts, in order, as `req.files`.
 */
@Injectable()
export class EventUploadInterceptor implements NestInterceptor {
  private readonly images = new ImagesInterceptor();

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.is('multipart/form-data')) return next.handle();

    await Promise.resolve(
      this.images.intercept(context, { handle: () => EMPTY }),
    ).catch((error: unknown) => {
      throw uploadRefusal(error);
    });
    request.body = readPayload(request.body as Record<string, unknown>);
    return next.handle();
  }
}
