'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/shadcn';

/** Matches the existing notebook dialog tokens and delegates modal semantics to Radix. */
export function PrivateStudyDialog({
  open,
  onClose,
  title,
  description,
  children,
  busy = false,
  focusTargetId,
  fallbackFocusId,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
  busy?: boolean;
  focusTargetId?: string;
  fallbackFocusId?: string;
}) {
  const returnFocus = useRef({ focusTargetId, fallbackFocusId });
  useEffect(() => {
    if (open) returnFocus.current = { focusTargetId, fallbackFocusId };
  }, [open, focusTargetId, fallbackFocusId]);
  return (
    <Dialog.Root
      open={open}
      modal
      onOpenChange={(value) => {
        if (!value && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-foreground/35 backdrop-blur-[1px]" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-[70] grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card text-card-foreground shadow-lg outline-none"
          onCloseAutoFocus={(event) => {
            const { focusTargetId: target, fallbackFocusId: fallback } = returnFocus.current;
            if (!target && !fallback) return;
            event.preventDefault();
            (
              document.getElementById(target ?? '') ?? document.getElementById(fallback ?? '')
            )?.focus();
          }}
        >
          <header className="flex items-start justify-between gap-3 border-b border-line p-4 sm:p-5">
            <div className="min-w-0">
              <Dialog.Title className="text-2xl font-extrabold tracking-tight break-words">
                {title}
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" disabled={busy} aria-label="Cerrar diálogo">
                <X aria-hidden="true" className="size-5" />
              </Button>
            </Dialog.Close>
          </header>
          <div className="min-h-0 overflow-y-auto p-4 sm:p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function UnsaveCollectionConfirmation({
  count,
  busy,
  error,
  onCancel,
  onConfirm,
  focusTargetId,
  fallbackFocusId,
}: {
  count: number | null;
  busy: boolean;
  error?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  focusTargetId?: string;
  fallbackFocusId?: string;
}) {
  return (
    <PrivateStudyDialog
      open={count !== null}
      onClose={onCancel}
      title="Quitar de Guardados"
      description="El material original no se elimina."
      busy={busy}
      focusTargetId={focusTargetId}
      fallbackFocusId={fallbackFocusId}
    >
      <p className="font-bold" aria-live="polite">
        También se quita de {count} {count === 1 ? 'colección' : 'colecciones'}
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive-ink">
          No pudimos quitar el material. No se confirmó ningún cambio; vuelve a intentar.
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button onClick={onConfirm} disabled={busy}>
          Confirmar y quitar
        </Button>
      </div>
    </PrivateStudyDialog>
  );
}
