'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/authStore';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { recordSubjectView, setSubjectFollowed } from '@/lib/subject-follows-client';
import { Button } from '@/components/ui/shadcn';
import { usePrivateRead } from '@/components/profile/private-space-read';

function OwnerFollow({ subjectId }: { subjectId: string }) {
  const visit = useCallback(() => recordSubjectView(subjectId), [subjectId]);
  const read = usePrivateRead(visit);
  const [changed, setChanged] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);
  if (read.state.status === 'loading')
    return (
      <Button type="button" size="lg" variant="outline" disabled>
        Cargando seguimiento…
      </Button>
    );
  if (read.state.status === 'error')
    return (
      <Button type="button" size="lg" variant="outline" onClick={read.retry}>
        Reintentar seguimiento
      </Button>
    );
  const following = changed ?? read.state.data.following;
  const toggle = async () => {
    setWorking(true);
    setError(false);
    try {
      setChanged((await setSubjectFollowed(subjectId, !following)).following);
    } catch {
      setError(true);
    } finally {
      setWorking(false);
    }
  };
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        size="lg"
        variant="outline"
        aria-pressed={following}
        disabled={working}
        onClick={() => void toggle()}
      >
        {following ? 'Dejar de seguir materia' : 'Seguir materia'}
      </Button>
      {error ? (
        <p role="alert" className="max-w-56 text-sm text-destructive-ink">
          No pudimos cambiar el seguimiento. Probá de nuevo.
        </p>
      ) : null}
    </div>
  );
}

export function SubjectFollowControl({ subjectId, code }: { subjectId: string; code: string }) {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.isLoading);
  if (loading)
    return (
      <Button type="button" size="lg" variant="outline" disabled>
        Cargando seguimiento…
      </Button>
    );
  if (!user)
    return (
      <Button asChild size="lg" variant="outline">
        <Link href={loginHrefForReturnPath(`/materias/${encodeURIComponent(code)}`)}>
          Seguir materia
        </Link>
      </Button>
    );
  return <OwnerFollow key={`${user.id}:${subjectId}`} subjectId={subjectId} />;
}
