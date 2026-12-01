'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { Button, LoadingState } from '@/components/ui/shadcn';
import { loginHrefForReturnPath } from '@/lib/auth-return-path';
import { getApiError } from '@/lib/apiHelpers';
import {
  categories,
  contactNotice,
  getNotice,
  intents,
  methods,
  modalities,
  noticePath,
  noticePhoto,
  noticePrice,
  saveNotice,
  type Contact,
  type Notice,
} from '@/lib/classifieds-client';
import { useAuthStore } from '@/stores/authStore';

export function NoticeDetail({ id }: { id: string }) {
  const viewer = useAuthStore((state) => state.user?.id);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [failed, setFailed] = useState(false);
  const [contact, setContact] = useState<(Contact & { viewer: string }) | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const returnPath = noticePath(id);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void getNotice(id)
      .then((value) => {
        if (active) setNotice(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id, viewer, authLoading]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(getApiError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 px-5 py-8">
      <Link className="font-semibold text-link" href="/clasificados">
        ← Clasificados
      </Link>
      {failed || (!notice && !authLoading && message) ? (
        <p role="alert">Aviso no disponible.</p>
      ) : null}
      {!notice && !failed ? <LoadingState heading="Cargando aviso…" /> : null}
      {notice && !failed ? (
        <article className="grid gap-5 rounded-2xl border border-line bg-card p-5 sm:p-8">
          <p className="font-bold text-primary">
            {intents[notice.intent]} · {notice.faculty.shortName}
          </p>
          <h1 className="text-3xl font-extrabold sm:text-5xl">{notice.title}</h1>
          <p className="text-muted-foreground">
            Publicado por {notice.author.displayName || notice.author.username}
          </p>
          {notice.photos.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {notice.photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={photo.id}
                  src={noticePhoto(id, photo.id)}
                  alt={`Foto ${photo.position + 1} del aviso`}
                  className="max-h-96 w-full rounded-xl object-contain"
                />
              ))}
            </div>
          ) : null}
          <p className="whitespace-pre-wrap break-words">{notice.description}</p>
          <dl className="grid gap-2 text-sm">
            {[
              ['Categoría', notice.category && categories[notice.category]],
              ['Estado', notice.condition],
              ['Entrega', notice.delivery],
              ['Materias', notice.subjects.map(({ subject }) => subject.name).join(', ')],
              ['Modalidad', notice.modality && modalities[notice.modality]],
              ['Disponibilidad', notice.schedule],
              ['Precio', noticePrice(notice)],
            ].map(([label, value]) =>
              value ? (
                <div key={label} className="flex gap-2">
                  <dt className="font-bold">{label}:</dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
          <div className="flex flex-wrap gap-2">
            {viewer ? (
              <>
                <Button
                  disabled={busy || authLoading}
                  onClick={() =>
                    void perform(async () => {
                      setContact(null);
                      setContact({ ...(await contactNotice(id)), viewer });
                    })
                  }
                >
                  Contactar
                </Button>
                <Button
                  variant="outline"
                  disabled={busy || authLoading}
                  aria-pressed={notice.saved}
                  onClick={() =>
                    void perform(async () => {
                      const { saved } = await saveNotice(id, !notice.saved);
                      setNotice({ ...notice, saved });
                    })
                  }
                >
                  {notice.saved ? 'Quitar de guardados' : 'Guardar'}
                </Button>
              </>
            ) : (
              <>
                <Button asChild>
                  <Link href={loginHrefForReturnPath(returnPath)}>Contactar</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={loginHrefForReturnPath(returnPath)}>Guardar</Link>
                </Button>
              </>
            )}
            {viewer !== notice.authorId ? (
              <ReportDialog
                targetId={id}
                targetType="CLASSIFIED"
                returnPath={returnPath}
                onReported={setMessage}
              />
            ) : null}
          </div>
          {contact && contact.viewer === viewer ? (
            <a className="font-bold text-link" href={contact.href} target="_blank" rel="noreferrer">
              Abrir {methods[contact.method]}
            </a>
          ) : null}
          {message ? <p role="status">{message}</p> : null}
          <p className="rounded-xl bg-secondary p-4 text-sm">
            Acordá el contacto directamente y elegí un lugar público y seguro. DevsProject no
            gestiona pagos ni reservas.{' '}
            <Link className="underline" href="/normas">
              Ver normas
            </Link>
            .
          </p>
        </article>
      ) : null}
    </main>
  );
}
