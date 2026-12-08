'use client';

import { useEffect, useState } from 'react';
import { getMyProgress, type Progress } from '@/lib/progress-client';
import { getMySubmissions, type Submission } from '@/lib/submissions-client';
import type { User } from '@/types/auth';
import { avatarSrc } from './account';

export function AccountSummary({ user }: { user: User }) {
  const [summary, setSummary] = useState<{
    progress?: Progress;
    submissions?: Submission[];
  } | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.allSettled([getMyProgress(), getMySubmissions()]).then(
      ([progress, submissions]) => {
        if (active)
          setSummary({
            progress: progress.status === 'fulfilled' ? progress.value : undefined,
            submissions: submissions.status === 'fulfilled' ? submissions.value : undefined,
          });
      },
    );
    return () => {
      active = false;
    };
  }, [user.id]);
  return (
    <div className="mb-2 border-b border-line p-3 text-sm">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- existing account avatar source */}
        <img
          alt=""
          className="size-12 rounded-full border-[1.5px] border-foreground object-cover"
          height={48}
          src={avatarSrc(user)}
          width={48}
        />
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold">{user.displayName || user.username}</p>
          <p className="truncate text-muted-foreground">@{user.username}</p>
        </div>
      </div>
      {summary?.progress ? (
        <p className="mt-3 inline-flex rounded-full border border-foreground bg-lime px-3 py-1 font-extrabold">
          Nv. {summary.progress.level} · {summary.progress.levelName}
        </p>
      ) : null}
      {summary?.submissions ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <p>
            <b className="block text-xl">{summary.submissions.length}</b>aportes
          </p>
          <p>
            <b className="block text-xl">
              {summary.submissions.filter((item) => item.status === 'PENDING_REVIEW').length}
            </b>
            en revisión previa
          </p>
        </div>
      ) : null}
      {summary === null ? (
        <p className="mt-2 text-muted-foreground" role="status">
          Cargando resumen…
        </p>
      ) : !summary.progress && !summary.submissions ? (
        <p className="mt-2 text-muted-foreground">Resumen no disponible.</p>
      ) : null}
    </div>
  );
}
