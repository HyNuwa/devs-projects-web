'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';

import { ModerationHeader } from '@/components/moderation/ModerationHeader';
import { useModerationFaculty } from '@/components/moderation/useModerationFaculty';
import { Button } from '@/components/ui/shadcn';
import { getApiError } from '@/lib/apiHelpers';
import { type Organizer, type OrganizerDecision, organizers } from '@/lib/organizers-client';
import { useFacultyOptions } from '@/lib/use-faculty-options';
import { useAuthStore } from '@/stores/authStore';

import { SessionLoading, SignInPrompt } from './event-page-parts';

const STATUS = {
  PENDING: 'Pendiente',
  VERIFIED: 'Verificada',
  REJECTED: 'Rechazada',
  REVOKED: 'Verificación retirada',
};
const STAFF_ROLES = new Set(['MODERATOR', 'ADMIN', 'SUPERADMIN']);
const inputStyle = 'rounded-lg border border-border bg-card p-2 text-foreground';
const panelStyle = 'grid gap-3 rounded-xl border border-border bg-card p-4';

export function OrganizerPanel({ staff = false }: { staff?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const loadingAuth = useAuthStore((state) => state.isLoading);
  if (loadingAuth) return <SessionLoading />;
  if (!user)
    return (
      <SignInPrompt
        heading="Organizadores"
        description="Iniciá sesión para continuar."
        returnPath={staff ? '/admin/organizadores' : '/eventos/organizadores'}
      />
    );
  if (staff && !STAFF_ROLES.has(user.role))
    return <p role="alert">No tenés acceso a esta sección.</p>;
  return staff ? (
    <StaffPanel key={user.id} isAdmin={user.role !== 'MODERATOR'} />
  ) : (
    <Panel key={user.id} staff={false} isAdmin={false} />
  );
}

function StaffPanel({ isAdmin }: { isAdmin: boolean }) {
  const faculty = useModerationFaculty();
  const facultyId = isAdmin ? faculty : undefined;
  return <Panel key={facultyId ?? ''} facultyId={facultyId} staff isAdmin={isAdmin} />;
}

function Panel({
  staff,
  isAdmin,
  facultyId,
}: {
  staff: boolean;
  isAdmin: boolean;
  facultyId?: string;
}) {
  const [items, setItems] = useState<Organizer[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void (staff ? organizers.staff(facultyId) : organizers.mine())
      .then((value) => {
        if (active) {
          setItems(value);
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [staff, facultyId, attempt]);

  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      setAttempt((value) => value + 1);
      return true;
    } catch (cause) {
      setError(getApiError(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid max-w-4xl gap-5 p-6 font-sans">
      {staff ? (
        <ModerationHeader
          active="organizadores"
          description="Verificación y membresía de agrupaciones."
        />
      ) : (
        <>
          <Link href="/eventos" className="text-link underline">
            Volver a Eventos
          </Link>
          <h1 className="text-3xl font-extrabold">Mis agrupaciones</h1>
        </>
      )}
      {!staff ? <VerificationForm busy={busy} change={change} /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {loadFailed ? (
        <p role="alert">
          No pudimos cargar las agrupaciones.{' '}
          <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>
            Reintentar
          </Button>
        </p>
      ) : null}
      {!items && !loadFailed ? <p role="status">Cargando agrupaciones…</p> : null}
      {items?.length === 0 ? <p>No hay agrupaciones para mostrar.</p> : null}
      {items?.map((item) => (
        <section key={item.id} className={panelStyle} aria-label={item.name}>
          <h2 className="text-xl font-bold">
            {item.name} · {STATUS[item.status]}
          </h2>
          {item.contact ? <p>Contacto oficial: {item.contact}</p> : null}
          {item.reason ? <p>Motivo: {item.reason}</p> : null}
          {isAdmin && item.status === 'PENDING' ? (
            <ReasonForm
              busy={busy}
              actions={[
                ['approve', 'Aprobar'],
                ['reject', 'Rechazar'],
              ]}
              onSubmit={(action, reason) =>
                change(() => organizers.decide(item.id, action as OrganizerDecision, reason))
              }
            />
          ) : null}
          {isAdmin && item.status === 'VERIFIED' ? (
            <ReasonForm
              busy={busy}
              actions={[['revoke', 'Retirar verificación']]}
              onSubmit={(_, reason) => change(() => organizers.decide(item.id, 'revoke', reason))}
            />
          ) : null}
          {item.status === 'VERIFIED' ? (
            <>
              <h3 className="font-bold">Miembros</h3>
              {!staff ? (
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const username = String(new FormData(form).get('username')).trim();
                    if (username && (await change(() => organizers.add(item.id, username))))
                      form.reset();
                  }}
                >
                  <label className="grid gap-1">
                    Nombre de usuario
                    <input className={inputStyle} name="username" required maxLength={40} />
                  </label>
                  <Button disabled={busy} type="submit">
                    Agregar miembro
                  </Button>
                </form>
              ) : null}
              {item.members.map(({ user }) => (
                <div className="flex flex-wrap items-center gap-2" key={user.id}>
                  <span>@{user.username}</span>
                  {staff ? (
                    <ReasonForm
                      busy={busy}
                      actions={[[user.id, 'Quitar miembro']]}
                      onSubmit={(_, reason) =>
                        change(() => organizers.staffRemove(item.id, user.id, reason))
                      }
                    />
                  ) : (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => void change(() => organizers.remove(item.id, user.id))}
                    >
                      Quitar miembro
                    </Button>
                  )}
                </div>
              ))}
            </>
          ) : null}
        </section>
      ))}
    </main>
  );
}

type Change = (action: () => Promise<unknown>) => Promise<boolean>;

function VerificationForm({ busy, change }: { busy: boolean; change: Change }) {
  const { faculties, retryFaculties } = useFacultyOptions();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get('name')).trim();
    const facultyId = String(values.get('facultyId'));
    const contact = String(values.get('contact')).trim();
    if (await change(() => organizers.request({ name, facultyId, contact }))) form.reset();
  }
  return (
    <form className={panelStyle} onSubmit={submit} aria-label="Pedir verificación">
      <h2 className="text-xl font-bold">Pedir verificación</h2>
      <label className="grid gap-1">
        Nombre de la agrupación
        <input className={inputStyle} name="name" required minLength={2} maxLength={120} />
      </label>
      <label className="grid gap-1">
        Facultad
        <select className={inputStyle} name="facultyId" required defaultValue="">
          <option value="" disabled>
            Elegí una facultad
          </option>
          {faculties.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {retryFaculties ? (
        <Button onClick={retryFaculties} type="button" variant="outline">
          Reintentar facultades
        </Button>
      ) : null}
      <label className="grid gap-1">
        Correo institucional o enlace al perfil oficial
        <input className={inputStyle} name="contact" required maxLength={320} />
      </label>
      <Button disabled={busy || faculties.length === 0} type="submit">
        Pedir verificación
      </Button>
    </form>
  );
}

function ReasonForm({
  actions,
  busy,
  onSubmit,
}: {
  actions: [string, string][];
  busy: boolean;
  onSubmit: (action: string, reason: string) => Promise<boolean>;
}) {
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const action = submitter instanceof HTMLButtonElement ? submitter.value : actions[0][0];
        const reason = String(new FormData(form).get('reason')).trim();
        if (reason && (await onSubmit(action, reason))) form.reset();
      }}
    >
      <label className="grid gap-1">
        Motivo
        <input className={inputStyle} name="reason" required maxLength={1000} />
      </label>
      {actions.map(([action, label]) => (
        <Button disabled={busy} key={action} type="submit" value={action} variant="outline">
          {label}
        </Button>
      ))}
    </form>
  );
}
