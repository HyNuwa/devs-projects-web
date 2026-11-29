'use client';

import { ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/components/ui/shadcn/utils';

/** A flyer the evento already has, previewed from where the API serves it. */
export type StoredEventImage = { path: string; url: string };

/** A flyer chosen in the form, with the object URL of its preview, or one the evento has. */
export type EventImage = { file: File; url: string } | StoredEventImage;

const revokePreview = (image: EventImage) => {
  if ('file' in image) URL.revokeObjectURL(image.url);
};

export const MAX_EVENT_IMAGES = 3;
const MAX_EVENT_IMAGE_BYTES = 5 * 1024 * 1024;
const EVENT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * The flyers of an evento (openspec events/publishing «Flyers»): up to 3 JPG,
 * PNG or WebP files of at most 5 MB, previewed in order, the first as the
 * cover. Without any, `generatedCover` stands in where the cover goes.
 */
export function EventImagesField({
  disabled = false,
  generatedCover,
  onChange,
  value,
}: {
  disabled?: boolean;
  generatedCover: React.ReactNode;
  onChange: (images: EventImage[]) => void;
  value: EventImage[];
}) {
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  // The previews still shown when the form goes away.
  useEffect(
    () => () => {
      for (const image of latest.current) revokePreview(image);
    },
    [],
  );

  const add = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = '';
    let refusal: string | null = null;
    const accepted: EventImage[] = [];
    for (const file of chosen) {
      if (value.length + accepted.length >= MAX_EVENT_IMAGES) {
        refusal = 'Podés subir hasta 3 imágenes.';
      } else if (!EVENT_IMAGE_TYPES.includes(file.type)) {
        refusal = 'Solo se aceptan imágenes JPG, PNG o WebP.';
      } else if (file.size > MAX_EVENT_IMAGE_BYTES) {
        refusal = 'Cada imagen puede pesar hasta 5 MB.';
      } else {
        accepted.push({ file, url: URL.createObjectURL(file) });
      }
    }
    setError(refusal);
    if (accepted.length > 0) onChange([...value, ...accepted]);
  };

  const remove = (index: number) => {
    revokePreview(value[index]);
    setError(null);
    onChange(value.filter((_, at) => at !== index));
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-start gap-2.5">
        {value.length === 0 ? (
          <div className="aspect-square w-[250px] max-w-full overflow-hidden rounded-2xl border-2 border-foreground">
            {generatedCover}
          </div>
        ) : null}
        <ol
          aria-label="Imágenes del evento"
          className={cn('flex flex-wrap items-start gap-2.5', value.length === 0 && 'sr-only')}
        >
          {value.map((image, index) => (
            <li
              className={cn(
                'relative aspect-square overflow-hidden border-foreground',
                index === 0
                  ? 'w-[250px] max-w-full rounded-2xl border-2'
                  : 'w-[84px] rounded-xl border-[1.5px]',
              )}
              key={image.url}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL preview */}
              <img
                alt={
                  'file' in image
                    ? `Imagen ${index + 1}: ${image.file.name}`
                    : `Imagen ${index + 1}`
                }
                className="size-full object-cover"
                src={image.url}
              />
              {index === 0 ? (
                <span className="absolute bottom-2 left-2 rounded-[7px] bg-foreground px-2 py-0.5 font-sans text-[0.6875rem] font-extrabold text-background">
                  Portada
                </span>
              ) : null}
              <button
                aria-label={`Quitar imagen ${index + 1}`}
                className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full border-[1.5px] border-foreground bg-card text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                disabled={disabled}
                onClick={() => remove(index)}
                type="button"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ol>
        {value.length < MAX_EVENT_IMAGES ? (
          <label
            className={cn(
              'flex size-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-primary/45 bg-secondary font-sans text-[0.71875rem] font-extrabold text-primary focus-within:ring-[3px] focus-within:ring-ring',
              disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            <input
              accept={EVENT_IMAGE_TYPES.join(',')}
              aria-label="Agregar imagen"
              className="sr-only"
              disabled={disabled}
              multiple
              onChange={add}
              type="file"
            />
            <ImagePlus aria-hidden="true" className="size-5" />
            Agregar
          </label>
        ) : null}
      </div>
      <p className="max-w-[52ch] font-sans text-[0.78125rem] font-semibold leading-normal text-muted-foreground">
        Cuadrada o vertical (4:5), hasta 3 imágenes. La primera es la portada. Si no subís ninguna,
        armamos una portada con el título y el color del tipo.
      </p>
      {error ? (
        <p className="font-sans text-sm font-bold text-destructive-ink" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
