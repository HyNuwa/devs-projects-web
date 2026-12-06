'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { MaterialCreateForm } from './MaterialCreateForm';
import { useUploadNavigation } from './UploadNavigationProvider';
import styles from './MaterialUploadDialog.module.css';

export function MaterialUploadDialog({
  initialSubjectId,
  intercepted = false,
  fallbackBackground,
}: {
  initialSubjectId?: string;
  intercepted?: boolean;
  fallbackBackground?: React.ReactNode;
}) {
  const router = useRouter();
  const navigation = useUploadNavigation();
  const [needsFallback] = useState(() => intercepted && !navigation?.origin()?.trigger.isConnected);
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    const origin = navigation?.origin();
    if (intercepted && origin?.trigger.isConnected) router.back();
    else router.replace(origin?.href ?? '/universidades');
  };
  return (
    <>
      {needsFallback && fallbackBackground && (
        <div className={styles.fallback} aria-hidden="true">
          {fallbackBackground}
        </div>
      )}
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content
            aria-modal="true"
            className={styles.dialog}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              navigation?.restoreFocus();
            }}
            onPointerDownOutside={(event) => event.preventDefault()}
          >
            <Dialog.Title className="sr-only">Subir material</Dialog.Title>
            <Dialog.Description className="sr-only">
              Elegí dónde compartir tu archivo y completá los datos del material.
            </Dialog.Description>
            <Dialog.Close className={styles.close} aria-label="Cerrar">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
            <AuthGuard>
              <MaterialCreateForm
                initialSubjectId={initialSubjectId}
                embedded
                onRequestClose={close}
              />
            </AuthGuard>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
