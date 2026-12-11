import { screen, within } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

type User = ReturnType<typeof userEvent.setup>;

const DAY_MS = 24 * 3_600_000;
const jujuyDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Jujuy',
});

/** The Jujuy calendar day `days` from now, as a date input holds it. */
export const jujuyDay = (days: number) =>
  jujuyDayFormat.format(new Date(Date.now() + days * DAY_MS));

export const DESCRIPTION =
  'Un taller práctico para aprender ramas, merges y pull requests con Git.';

export const FI = { id: 'faculty-fi', label: 'Facultad de Ingeniería · UNJU' };

export const fecha = (number: number) => screen.getByRole('group', { name: `Fecha ${number}` });

export async function fillFecha(
  user: User,
  number: number,
  { date, start, end }: { date: string; start: string; end?: string },
) {
  const row = within(fecha(number));
  await user.type(row.getByLabelText('Día'), date);
  await user.type(row.getByLabelText('Empieza'), start);
  if (end) await user.type(row.getByLabelText('Termina'), end);
}

/** A valid presencial Taller at FI for one fecha next week, confirmed. */
export async function fillValidEvent(user: User, { confirm = true } = {}) {
  await user.type(screen.getByLabelText('Nombre del evento'), 'Taller de Git');
  await user.click(screen.getByLabelText('Taller'));
  await user.click(screen.getByLabelText('Descripción'));
  await user.paste(DESCRIPTION);
  await fillFecha(user, 1, { date: jujuyDay(7), start: '17:30', end: '20:30' });
  await user.click(screen.getByLabelText('Presencial'));
  await screen.findByRole('option', { name: FI.label });
  await user.selectOptions(screen.getByLabelText('Facultad'), FI.id);
  await user.type(screen.getByLabelText('Aula o espacio'), 'Aula 15');
  await user.click(screen.getByLabelText('Abierto a todos'));
  if (confirm) await user.click(screen.getByRole('checkbox', { name: /Es un evento real/ }));
}

export const flyer = (name: string, type = 'image/png') =>
  new File([new Uint8Array(16)], name, { type });

/** jsdom has no object URLs; each preview gets `blob:preview-<n>`. */
export function stubObjectUrls() {
  let created = 0;
  URL.createObjectURL = vi.fn(() => `blob:preview-${++created}`);
  URL.revokeObjectURL = vi.fn();
}
