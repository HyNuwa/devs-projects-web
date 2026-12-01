import { Suspense } from 'react';

import { OrganizerPanel } from '@/components/events/OrganizerPanel';

export default function ModerationOrganizersPage() {
  return (
    <Suspense fallback={null}>
      <OrganizerPanel staff />
    </Suspense>
  );
}
