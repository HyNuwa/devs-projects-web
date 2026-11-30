import { TipoPill } from '@/components/events/EventCard';
import { EventCover } from '@/components/events/EventCover';
import { eventModalityLabels } from '@/components/events/event-labels';
import { eventImageUrl, jujuyDateParts, jujuyEntryLabel } from '@/lib/events-client';
import type { EventCaseTarget } from '@/lib/moderation-client';

/** «SÁB 5 DIC · 17:30 – 20:00» on the Jujuy clock; a different end day reads in full. */
function fechaLabel({ startsAt, endsAt }: EventCaseTarget['dates'][number]) {
  const start = jujuyEntryLabel(startsAt);
  if (!endsAt) return start;
  const end = jujuyDateParts(endsAt);
  return end.date === jujuyDateParts(startsAt).date
    ? `${start} – ${end.time}`
    : `${start} – ${jujuyEntryLabel(endsAt)}`;
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div>
      <dt className="text-xs font-extrabold uppercase tracking-[0.15em]">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

/**
 * An evento as a moderator reviews it (openspec events/publishing «Evento casos
 * in the moderation panel»). Its links are plain text: nothing here opens them.
 */
export function EventCasePreview({ target }: { target: EventCaseTarget }) {
  const links = [
    ['Enlace online', target.onlineUrl],
    ['Inscripción', target.registrationUrl],
  ] as const;
  return (
    <div className="grid content-start gap-4">
      <div className="relative aspect-[4/5] w-full max-w-60 overflow-hidden rounded-xl border-[1.5px] border-foreground bg-[#EFE8DA]">
        {target.cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- a flyer served by the API host
          <img
            alt={`Flyer de ${target.title}`}
            className="absolute inset-0 size-full object-cover"
            src={eventImageUrl(target.cover)}
          />
        ) : (
          <EventCover
            category={target.category}
            className="absolute inset-0"
            title={target.title}
          />
        )}
      </div>
      <dl className="grid gap-3">
        <Field label="Tipo">
          <TipoPill category={target.category} />
        </Field>
        <Field label="Facultad">{target.faculty.name}</Field>
        <div>
          <dt
            className="text-xs font-extrabold uppercase tracking-[0.15em]"
            id={`fechas-${target.id}`}
          >
            Fechas
          </dt>
          <dd className="mt-1">
            <ul aria-labelledby={`fechas-${target.id}`} className="grid gap-1 text-sm">
              {target.dates.map((fecha, index) => (
                <li key={`${fecha.startsAt}-${index}`}>
                  <time dateTime={fecha.startsAt}>{fechaLabel(fecha)}</time>
                </li>
              ))}
            </ul>
          </dd>
        </div>
        <Field label="Lugar">{target.place ?? eventModalityLabels.VIRTUAL}</Field>
        {links.map(([label, url]) =>
          url ? (
            <Field key={label} label={label}>
              <span className="break-all font-mono text-xs">{url}</span>
            </Field>
          ) : null,
        )}
        <Field label="Descripción">
          <span className="whitespace-pre-line leading-relaxed">{target.description}</span>
        </Field>
      </dl>
    </div>
  );
}
