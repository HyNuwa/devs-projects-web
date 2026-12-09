export const PRIVATE_MATERIALS_CHANGED = 'private-materials-changed';

/** Invalidate session-owned reads in this tab; no private data enters the event. */
export function notifyPrivateMaterialsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PRIVATE_MATERIALS_CHANGED));
}
