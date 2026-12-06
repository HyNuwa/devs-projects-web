'use client';

import { createContext, useContext, useMemo, useRef } from 'react';

type UploadOrigin = { href: string; trigger: HTMLAnchorElement };
const UploadNavigationContext = createContext<{
  origin: () => UploadOrigin | null;
  restoreFocus: () => void;
} | null>(null);

/** Remember the actual initiating link without changing Next's navigation semantics. */
export function UploadNavigationProvider({ children }: { children: React.ReactNode }) {
  const origin = useRef<UploadOrigin | null>(null);
  const value = useMemo(
    () => ({
      origin: () => origin.current,
      restoreFocus: () => {
        const trigger = origin.current?.trigger;
        requestAnimationFrame(() => {
          if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        });
      },
    }),
    [],
  );
  return (
    <UploadNavigationContext.Provider value={value}>
      <div
        className="contents"
        onClickCapture={(event) => {
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
          if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
          const url = new URL(anchor.href, window.location.href);
          if (url.origin === window.location.origin && url.pathname === '/materiales/nuevo') {
            origin.current = {
              href: window.location.pathname + window.location.search + window.location.hash,
              trigger: anchor,
            };
          }
        }}
      >
        {children}
      </div>
    </UploadNavigationContext.Provider>
  );
}

export function useUploadNavigation() {
  return useContext(UploadNavigationContext);
}
