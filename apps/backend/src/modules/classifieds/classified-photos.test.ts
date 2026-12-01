import * as sharpModule from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClassifiedPhotos } from './classified-photos';

const sharp = sharpModule.default ?? sharpModule;
const prepare = (buffer: Buffer) =>
  new ClassifiedPhotos().prepare([{ buffer }]);

const jpeg = () =>
  sharp({ create: { width: 640, height: 420, channels: 3, background: 'red' } })
    .jpeg()
    .toBuffer();

describe('ClassifiedPhotos', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns a Spanish validation error for a JPEG with corrupt pixel data', async () => {
    const bytes = await jpeg();
    const truncated = bytes.subarray(0, Math.floor(bytes.length / 2));
    await expect(sharp(truncated).metadata()).resolves.toMatchObject({
      format: 'jpeg',
    });
    await expect(prepare(truncated)).rejects.toMatchObject({
      message: 'La foto 1 no es un JPG, PNG o WebP válido.',
      status: 400,
    });
  });

  it('does not turn the pixel limit into an invalid photo', async () => {
    const bytes = await sharp({
      create: { width: 6001, height: 4000, channels: 3, background: 'red' },
    })
      .jpeg()
      .toBuffer();
    await expect(prepare(bytes)).rejects.toThrow(
      'Input image exceeds pixel limit',
    );
  });

  it.each(['metadata', 'toBuffer'] as const)(
    'does not turn an unexpected %s error into an invalid photo',
    async (operation) => {
      const bytes = await jpeg();
      const failure = new Error('Image processing failed unexpectedly');
      vi.spyOn(sharp.prototype, operation).mockRejectedValueOnce(failure);
      await expect(prepare(bytes)).rejects.toBe(failure);
    },
  );
});
