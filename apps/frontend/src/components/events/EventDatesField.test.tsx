import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_EVENT_DATE, type EventDateRow, EventDatesField } from './EventDatesField';

function Harness({ initial = [EMPTY_EVENT_DATE] }: { initial?: EventDateRow[] }) {
  const [rows, setRows] = useState(initial);
  return <EventDatesField onChange={setRows} value={rows} />;
}

const fecha = (number: number) => screen.getByRole('group', { name: `Fecha ${number}` });
const addButton = () => screen.queryByRole('button', { name: 'Agregar otra fecha' });

afterEach(cleanup);

describe('EventDatesField', () => {
  it('keeps one keyboard stop for each date and time field', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (const label of ['Día', 'Empieza', 'Termina']) {
      await user.tab();
      expect(within(fecha(1)).getByLabelText(label)).toHaveFocus();
    }
  });

  it('preserves native focus and values when the browser refuses a picker', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ date: '2026-12-12', startTime: '17:30', endTime: '' }]} />);
    const input = within(fecha(1)).getByLabelText('Día');
    const picker = vi.fn(() => {
      throw new DOMException('Not available', 'NotAllowedError');
    });
    Object.defineProperty(input, 'showPicker', { value: picker });
    await user.click(input);
    expect(picker).toHaveBeenCalledOnce();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('2026-12-12');
    expect(input).toHaveAttribute('type', 'date');
  });

  it('keeps a labeled native input when programmatic pickers are unavailable', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ date: '2026-12-12', startTime: '17:30', endTime: '' }]} />);
    await user.click(within(fecha(1)).getByLabelText('Día'));
    expect(within(fecha(1)).getByLabelText('Día')).toHaveFocus();
    expect(within(fecha(1)).getByLabelText('Día')).toHaveAttribute('type', 'date');
    expect(screen.getByText('Sábado 12 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Elegir (día|hora)/ })).not.toBeInTheDocument();
    await user.click(within(fecha(1)).getByLabelText('Empieza'));
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveFocus();
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveAttribute('type', 'time');
  });

  it('starts with one fecha that cannot be removed', () => {
    render(<Harness />);

    expect(within(fecha(1)).getByLabelText('Día')).toHaveValue('');
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveValue('');
    expect(within(fecha(1)).getByLabelText('Termina')).toHaveValue('');
    expect(screen.queryByRole('button', { name: /Quitar fecha/ })).not.toBeInTheDocument();
  });

  it('adds fechas up to 10 and then hides «Agregar otra fecha»', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    for (let count = 1; count < 10; count++) await user.click(addButton()!);

    expect(screen.getAllByRole('group', { name: /^Fecha \d+$/ })).toHaveLength(10);
    expect(addButton()).not.toBeInTheDocument();
    expect(screen.getByText('Llegaste al máximo de 10 fechas.')).toBeInTheDocument();
  });

  it('removes the chosen fecha while more than one remains', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        initial={[
          { date: '2026-12-05', startTime: '17:30', endTime: '' },
          { date: '2026-12-12', startTime: '18:00', endTime: '20:00' },
          { date: '2026-12-19', startTime: '10:00', endTime: '' },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Quitar fecha 2' }));

    expect(screen.getAllByRole('group', { name: /^Fecha \d+$/ })).toHaveLength(2);
    expect(within(fecha(1)).getByLabelText('Día')).toHaveValue('2026-12-05');
    expect(within(fecha(2)).getByLabelText('Día')).toHaveValue('2026-12-19');

    await user.click(screen.getByRole('button', { name: 'Quitar fecha 2' }));
    expect(screen.queryByRole('button', { name: /Quitar fecha/ })).not.toBeInTheDocument();
  });

  it('shows each fecha its own errors', () => {
    render(
      <EventDatesField
        errors={[undefined, { date: 'La fecha 2 tiene que empezar en el futuro.' }]}
        onChange={() => undefined}
        value={[EMPTY_EVENT_DATE, EMPTY_EVENT_DATE]}
      />,
    );

    expect(
      within(fecha(2)).getByText('La fecha 2 tiene que empezar en el futuro.'),
    ).toBeInTheDocument();
    expect(within(fecha(2)).getByLabelText('Día')).toHaveAttribute('aria-invalid', 'true');
    expect(within(fecha(1)).getByLabelText('Día')).toHaveAttribute('aria-invalid', 'false');
    expect(within(fecha(2)).getByRole('alert')).toHaveTextContent(
      'La fecha 2 tiene que empezar en el futuro.',
    );
  });

  it('keeps errors visible and described, without announcing them, when told not to', () => {
    render(
      <EventDatesField
        announceErrors={false}
        errors={[{ startTime: 'Indicá a qué hora empieza la fecha 1.' }]}
        onChange={() => undefined}
        value={[EMPTY_EVENT_DATE]}
      />,
    );

    const error = within(fecha(1)).getByText('Indicá a qué hora empieza la fecha 1.');
    expect(within(fecha(1)).getByLabelText('Empieza')).toHaveAttribute(
      'aria-describedby',
      error.id,
    );
    expect(within(fecha(1)).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says a fecha ends the next day only when its end is earlier than its start', () => {
    render(
      <EventDatesField
        onChange={() => undefined}
        value={[
          { date: '2026-12-05', startTime: '22:00', endTime: '02:00' },
          { date: '2026-12-12', startTime: '20:00', endTime: '20:00' },
          { date: '2026-12-19', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-26', startTime: '22:00', endTime: '' },
        ]}
      />,
    );

    expect(within(fecha(1)).getByText('Termina el día siguiente')).toBeInTheDocument();
    expect(within(fecha(1)).getByLabelText('Termina')).toHaveAccessibleDescription(
      'Termina el día siguiente',
    );
    for (const number of [2, 3, 4]) {
      expect(within(fecha(number)).queryByText('Termina el día siguiente')).not.toBeInTheDocument();
    }
  });
});
