'use client';

import { useEffect } from 'react';
import { recordMaterialOpen } from '@/lib/study-history-client';
import { useAuthStore } from '@/stores/authStore';

/** Pass an ID only while an available material is actually open, not prefetched. */
export function useRecordMaterialOpen(materialId: string | null) {
  const ownerId = useAuthStore((state) => state.user?.id ?? null);
  useEffect(() => {
    if (!ownerId || !materialId) return;
    void recordMaterialOpen(materialId).catch(() => undefined);
  }, [materialId, ownerId]);
}
