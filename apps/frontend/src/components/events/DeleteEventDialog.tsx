'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { Button, FieldError } from '@/components/ui/shadcn';
import { getApiError } from '@/lib/apiHelpers';
import { deleteEvent } from '@/lib/events-client';

/**
 * «Eliminar evento» behind a confirmation (openspec events/publishing
 * «Deleting an evento»), built as the community entries' delete dialog.
 * Nothing is sent until the author confirms; a failure stays in the dialog.
 */
export function DeleteEventDialog({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) setError(null);
  };

  const confirm = async () => {
    setError(null);
    setIsDeleting(true);
    try {
      await deleteEvent(id);
      setOpen(false);
      onDeleted();
    } catch (deleteError) {
      setError(getApiError(deleteError));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog.Root onOpenChange={handleOpenChange} open={open}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="destructive">
          <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Eliminar evento
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[min(34rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto border border-border bg-card p-5 text-card-foreground outline-none sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-sans text-2xl font-bold leading-tight">
                ¿Eliminar este evento?
              </Dialog.Title>
              <Dialog.Description className="mt-2 font-sans text-sm leading-relaxed text-muted-foreground">
                Deja de aparecer en el listado, en el calendario y en la búsqueda. No se puede
                deshacer.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button aria-label="Cerrar confirmación de eliminación" size="icon" variant="ghost">
                <X aria-hidden="true" className="size-5" />
              </Button>
            </Dialog.Close>
          </div>
          <FieldError>{error}</FieldError>
          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Dialog.Close asChild>
              <Button disabled={isDeleting} variant="outline">
                Cancelar
              </Button>
            </Dialog.Close>
            <Button disabled={isDeleting} onClick={confirm} variant="destructive">
              {isDeleting ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              Sí, eliminar evento
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
