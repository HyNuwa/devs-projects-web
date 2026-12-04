import Link from 'next/link';
import { Upload } from 'lucide-react';

import { cn } from '@/components/ui/shadcn/utils';

import { Illustration, focusRing } from './home-ui';

/**
 * The closing pink card of the phone Portada (MovilInicio): an invitation to upload
 * a resource. Wider screens reach upload from the header instead.
 */
export function HomeUploadPrompt() {
  return (
    <section aria-labelledby="home-upload-prompt" className="page-container mt-10 sm:hidden">
      <div className="relative flex min-h-[180px] flex-col overflow-hidden rounded-[18px] border-[1.5px] border-foreground bg-pastel-pink p-5">
        <h2
          className="max-w-[240px] font-sans text-[1.375rem] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground"
          id="home-upload-prompt"
        >
          ¿Tenés algo que te hubiera servido?
        </h2>
        <p className="mt-2 max-w-[220px] font-sans text-sm font-medium leading-snug text-foreground">
          Subilo: ayuda a la próxima camada.
        </p>
        <Link
          className={cn(
            'relative z-10 mt-4 inline-flex min-h-11 items-center gap-2 self-start rounded-[11px] bg-primary px-4 font-sans text-sm font-bold text-primary-foreground hover:bg-primary/90',
            focusRing,
          )}
          href="/materiales/nuevo"
        >
          <Upload aria-hidden="true" className="size-4" strokeWidth={2.2} />
          Subir material
        </Link>
        <Illustration
          className="pointer-events-none absolute -bottom-2 -right-3 h-auto w-[120px]"
          name="gatoCargando"
          sizes="120px"
        />
      </div>
    </section>
  );
}
