import { Plus, X } from 'lucide-react';

import { Button, Input } from '@/components/ui/shadcn';

/** One fecha as the form holds it: a Jujuy day and its start and optional end time. */
export type EventDateRow = { date: string; startTime: string; endTime: string };

export type EventDateErrors = Partial<Record<keyof EventDateRow, string>>;

export const EMPTY_EVENT_DATE: EventDateRow = { date: '', startTime: '', endTime: '' };

export const MAX_EVENT_DATES = 10;

const FIELDS = [
  { key: 'date', label: 'Día', type: 'date' },
  { key: 'startTime', label: 'Empieza', type: 'time' },
  { key: 'endTime', label: 'Termina', type: 'time' },
] as const satisfies readonly { key: keyof EventDateRow; label: string; type: string }[];

/**
 * The fechas of an evento (openspec events/publishing «What an evento holds»):
 * 1 to 10, each with a day, a start and an optional end on the Jujuy clock. A
 * fecha can be removed while another remains.
 */
export function EventDatesField({
  errors = [],
  onBlur,
  onChange,
  value,
}: {
  errors?: (EventDateErrors | undefined)[];
  onBlur?: () => void;
  onChange: (rows: EventDateRow[]) => void;
  value: EventDateRow[];
}) {
  const update = (index: number, key: keyof EventDateRow, next: string) =>
    onChange(value.map((row, at) => (at === index ? { ...row, [key]: next } : row)));

  return (
    <div className="grid gap-3">
      {value.map((row, index) => {
        const number = index + 1;
        const rowErrors = errors[index] ?? {};
        const messages = FIELDS.flatMap(({ key }) =>
          rowErrors[key] ? [{ key, message: rowErrors[key] }] : [],
        );
        return (
          <fieldset
            aria-labelledby={`dates-${index}-legend`}
            className="min-w-0 rounded-xl border-[1.5px] border-border px-3.5 pt-3 pb-3.5"
            key={index}
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span
                className="font-sans text-sm font-extrabold text-card-foreground"
                id={`dates-${index}-legend`}
              >
                {`Fecha ${number}`}
              </span>
              {value.length > 1 ? (
                <Button
                  aria-label={`Quitar fecha ${number}`}
                  onClick={() => onChange(value.filter((_, at) => at !== index))}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <X aria-hidden="true" className="size-4" />
                  Quitar
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
              {FIELDS.map(({ key, label, type }) => {
                const id = `dates-${index}-${key}`;
                return (
                  <div className="min-w-0" key={key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 font-sans text-xs">
                      <label className="font-extrabold text-card-foreground" htmlFor={id}>
                        {label}
                      </label>
                      {key === 'endTime' ? (
                        <span className="font-bold text-muted-foreground">Opcional</span>
                      ) : null}
                    </div>
                    <Input
                      aria-describedby={rowErrors[key] ? `${id}-error` : undefined}
                      aria-invalid={Boolean(rowErrors[key])}
                      id={id}
                      onBlur={onBlur}
                      onChange={(event) => update(index, key, event.target.value)}
                      type={type}
                      value={row[key]}
                    />
                  </div>
                );
              })}
            </div>
            {messages.map(({ key, message }) => (
              <p
                className="mt-2 font-sans text-sm font-bold text-destructive-ink"
                id={`dates-${index}-${key}-error`}
                key={key}
              >
                {message}
              </p>
            ))}
          </fieldset>
        );
      })}
      {value.length < MAX_EVENT_DATES ? (
        <Button
          className="justify-self-start"
          onClick={() => onChange([...value, EMPTY_EVENT_DATE])}
          type="button"
          variant="outline"
        >
          <Plus aria-hidden="true" className="size-4" />
          Agregar otra fecha
        </Button>
      ) : (
        <p className="font-sans text-xs font-semibold text-muted-foreground">
          Llegaste al máximo de 10 fechas.
        </p>
      )}
    </div>
  );
}
