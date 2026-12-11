import { TipoPill } from '@/components/events/EventCard';
import { EventCover } from '@/components/events/EventCover';
import { eventAudienceLabels, eventModalityLabels } from '@/components/events/event-labels';
import { TagChips } from '@/components/tags/PublicationTags';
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
  const flyers = target.images;
  const price = target.isFree ? 'Gratis' : target.priceNote;
  return (
    <div className="grid content-start gap-4">
      {flyers.length ? (
        <div className="grid max-w-md grid-cols-3 gap-2">
          {flyers.map((flyer, index) => (
            <figure className="grid content-start gap-1" key={flyer.path}>
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border-[1.5px] border-foreground bg-[#EFE8DA]">
                {/* eslint-disable-next-line @next/next/no-img-element -- a flyer served by the API host */}
                <img
                  alt={
                    index === 0
                      ? `Flyer de ${target.title}`
                      : `Flyer ${index + 1} de ${target.title}`
                  }
                  className="absolute inset-0 size-full object-cover"
                  src={eventImageUrl(flyer.path)}
                />
              </div>
              <figcaption className="text-xs font-bold text-secondary-foreground">
                {index === 0 ? 'Portada' : `Flyer ${index + 1}`}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="relative aspect-[4/5] w-full max-w-60 overflow-hidden rounded-xl border-[1.5px] border-foreground bg-[#EFE8DA]">
          <EventCover
            category={target.category}
            className="absolute inset-0"
            title={target.title}
          />
        </div>
      )}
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
        {price ? <Field label="Costo">{price}</Field> : null}
        {target.capacity ? (
          <Field label="Cupo">{`${target.capacity} lugares · informativo, lo indica el organizador`}</Field>
        ) : null}
        {target.audience ? (
          <Field label="¿Para quiénes es?">{eventAudienceLabels[target.audience]}</Field>
        ) : null}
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
        {target.tags?.length ? (
          <Field label="Etiquetas">
            <TagChips tags={target.tags} />
          </Field>
        ) : null}
      </dl>
    </div>
  );
}
