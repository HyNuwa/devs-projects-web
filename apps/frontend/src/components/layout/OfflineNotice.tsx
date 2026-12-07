'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { ConnectionNotice } from '@/components/ui/shadcn/state';

function subscribe(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/** A bottom notice in document flow: it cannot cover or clear an entered field. */
export function OfflineNotice() {
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  const pathname = usePathname();
  const [bottom, setBottom] = useState(0);
  useEffect(() => {
    if (!offline) return;
    const measure = () => {
      setBottom(
        document.querySelector('nav[aria-label="Secciones"]')?.getBoundingClientRect().height || 0,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [offline, pathname]);
  if (!offline) return null;
  return (
    <div
      data-slot="offline-notice"
      className="w-full shrink-0 px-4 py-3 lg:px-16"
      style={{ paddingBottom: bottom + 12 }}
    >
      <ConnectionNotice>
        Sin conexión. Lo que escribiste sigue en esta pantalla; esperá a que vuelva internet para
        enviarlo.
      </ConnectionNotice>
    </div>
  );
}
