import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/authStore';

import type { EventDateRow } from './EventDatesField';
import { EMPTY_EVENT_VALUES, EventForm, type EventFormValues } from './EventForm';
import {
  DESCRIPTION,
  FI,
  fecha,
  fillFecha,
  fillValidEvent,
  flyer,
  jujuyDay,
  stubObjectUrls,
} from './event-form.test-helpers';

const onSubmit = vi.fn();

type FormProps = Partial<Parameters<typeof EventForm>[0]>;

const form = (props: FormProps = {}) => (
  <EventForm
    author={{ name: 'Max', username: 'max' }}
    cancelHref="/eventos"
    faculties={[FI]}
    onSubmit={onSubmit}
    submitLabel="Publicar evento"
    {...props}
  />
);

function renderForm(props: FormProps = {}) {
  return render(form(props));
}

/** Renders the form and waits for the facultad its values hold to be selectable. */
async function renderWithFaculty(props: FormProps) {
  renderForm(props);
  await screen.findByRole('option', { name: FI.label });
}

const publish = () => screen.getByRole('button', { name: 'Publicar evento' });

/** A valid presencial Taller at FI, confirmed, with the given fechas. */
const validValues = (dates: EventDateRow[]): EventFormValues => ({
  ...EMPTY_EVENT_VALUES,
  title: 'Taller de Git',
  description: DESCRIPTION,
  category: 'WORKSHOP',
  facultyId: FI.id,
  audience: 'OPEN',
  modality: 'IN_PERSON',
  place: 'Aula 15',
  dates,
  confirmed: true,
});

/** The next 31st on the Jujuy calendar from tomorrow on. */
function nextThirtyFirst() {
  for (let days = 1; ; days++) if (jujuyDay(days).endsWith('-31')) return jujuyDay(days);
}
const preview = () => screen.getByRole('complementary', { name: 'Así se va a ver' });

it('uses the shared styled faculty select without changing its value or keyboard semantics', async () => {
  const user = userEvent.setup();
  renderForm();
  const faculty = screen.getByRole('combobox', { name: /Facultad/ });
  expect(faculty).toHaveAttribute('data-slot', 'select');
  expect(faculty).toHaveClass('appearance-none', 'min-h-11', 'focus-visible:ring-[3px]');
  await user.selectOptions(faculty, FI.id);
  expect(faculty).toHaveValue(FI.id);
  expect(faculty).toHaveFocus();
});

beforeEach(() => {
  onSubmit.mockReset();
  onSubmit.mockResolvedValue(undefined);
  stubObjectUrls();
  useAuthStore.setState({ isLoading: false, user: null });
});

afterEach(cleanup);

describe('EventForm', () => {
  it('lays the evento out in the seven sections of the canvas, signed by its author', () => {
    renderForm();

    const titles = [
      'Imagen del evento',
      'Qué es',
      'Cuándo',
      'Dónde',
      'Inscripción y cupo',
      'Quién organiza',
      'Publicación',
    ];
    for (const [index, title] of titles.entries()) {
      const section = screen.getByRole('region', { name: title });
      expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
        `${index + 1}${title}`,
      );
    }
    const organizer = screen.getByRole('region', { name: 'Quién organiza' });
    expect(within(organizer).getByText('Max')).toBeInTheDocument();
    expect(within(organizer).getByText('@max')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Crear evento' })).toBeInTheDocument();
  });

  it('marks every required field that is missing, without publishing', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(publish());

    for (const message of [
      'Escribí un nombre de al menos 5 caracteres.',
      'Elegí el tipo de evento.',
      'Escribí una descripción de al menos 20 caracteres.',
      'Elegí el día de la fecha 1.',
      'Indicá a qué hora empieza la fecha 1.',
      'Elegí la modalidad.',
      'Elegí la facultad.',
      'Indicá el aula o espacio, salvo que el evento sea virtual.',
      'Elegí para quiénes es.',
      'Confirmá que es un evento real y relacionado con la vida universitaria.',
    ]) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Nombre del evento')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('refuses values outside the limits the API enforces', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Nombre del evento'), 'Git');
    await user.type(screen.getByLabelText('Descripción'), 'Muy corta');
    await fillFecha(user, 1, { date: jujuyDay(-1), start: '17:30' });
    await user.click(screen.getByRole('button', { name: 'Agregar otra fecha' }));
    await fillFecha(user, 2, { date: jujuyDay(400), start: '17:30' });
    await user.click(screen.getByRole('button', { name: 'Agregar otra fecha' }));
    await fillFecha(user, 3, { date: jujuyDay(10), start: '18:00', end: '18:00' });
    await user.type(screen.getByLabelText('Link de inscripción'), 'http://forms.example.com/x');
    await user.type(screen.getByLabelText('Cupo'), '0');
    await user.click(publish());

    expect(
      await screen.findByText('Escribí un nombre de al menos 5 caracteres.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Escribí una descripción de al menos 20 caracteres.'),
    ).toBeInTheDocument();
    expect(
      within(fecha(1)).getByText('La fecha 1 tiene que empezar en el futuro.'),
    ).toBeInTheDocument();
    expect(
      within(fecha(2)).getByText('La fecha 2 tiene que empezar dentro del próximo año.'),
    ).toBeInTheDocument();
    expect(
      within(fecha(3)).getByText('La fecha 3 tiene que terminar después de empezar.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Los links tienen que empezar con https://.')).toBeInTheDocument();
    expect(
      screen.getByText('El cupo tiene que ser un número entero de 1 a 2147483647.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('«Cupo too large»: refuses 2147483648 and 1.5 with the API’s range, and takes 2147483647', async () => {
    const user = userEvent.setup();
    await renderWithFaculty({
      initialValues: validValues([{ date: jujuyDay(7), startTime: '17:30', endTime: '20:30' }]),
    });
    const cupo = screen.getByLabelText('Cupo');

    for (const value of ['2147483648', '1.5']) {
      await user.clear(cupo);
      await user.type(cupo, value);
      await user.click(publish());

      expect(
        await screen.findByText('El cupo tiene que ser un número entero de 1 a 2147483647.'),
      ).toBeInTheDocument();
      expect(cupo).toHaveAttribute('aria-invalid', 'true');
      expect(onSubmit).not.toHaveBeenCalled();
    }

    await user.clear(cupo);
    await user.type(cupo, '2147483647');
    await user.click(publish());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ capacity: 2147483647 });
    expect(cupo).toHaveAttribute('max', '2147483647');
  });

  describe('Costo', () => {
    const values = () => validValues([{ date: jujuyDay(7), startTime: '17:30', endTime: '20:30' }]);

    it('«Con costo without a note»: marks the price note as required and does not send the evento', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({ initialValues: values() });

      await user.click(screen.getByLabelText('Con costo'));
      const precioHeading = screen.getByText('Precio', { selector: 'label' }).parentElement!;
      expect(within(precioHeading).getByText('Obligatorio')).toBeInTheDocument();
      await user.click(publish());

      expect(await screen.findByText('Indicá el costo o elegí Gratis.')).toBeInTheDocument();
      expect(screen.getByLabelText('Precio')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByLabelText('Precio')).toHaveFocus();
      expect(onSubmit).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText('Precio'), '$500');
      await user.click(publish());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ isFree: false, priceNote: '$500' });
      expect(screen.queryByText('Indicá el costo o elegí Gratis.')).not.toBeInTheDocument();
    });

    it('takes Gratis, or no cost at all, without a price note', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({ initialValues: values() });

      await user.click(publish());
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('isFree');
      expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('priceNote');

      await user.click(screen.getByLabelText('Con costo'));
      await user.click(screen.getByLabelText('Gratis'));
      await user.click(publish());
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
      expect(onSubmit.mock.calls[1][0]).toMatchObject({ isFree: true });
      expect(onSubmit.mock.calls[1][0]).not.toHaveProperty('priceNote');
    });
  });

  it('caps every text at the length the API accepts', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText('Nombre del evento')).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText('Descripción')).toHaveAttribute('maxLength', '2000');
    expect(screen.getByLabelText('Aula o espacio')).toHaveAttribute('maxLength', '200');
    expect(screen.getByLabelText('Link de inscripción')).toHaveAttribute('maxLength', '500');
    await user.click(screen.getByLabelText('Con costo'));
    expect(screen.getByLabelText('Precio')).toHaveAttribute('maxLength', '80');
    expect(screen.getByText('0 / 120')).toBeInTheDocument();
    expect(screen.getByText('0 / 2000')).toBeInTheDocument();
  });

  it('hides and clears the place for Virtual, asking for the online link', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByLabelText('Presencial'));
    expect(screen.queryByLabelText('Link de la transmisión')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Aula o espacio'), 'Aula 15');

    await user.click(screen.getByLabelText('Virtual'));
    expect(screen.queryByLabelText('Aula o espacio')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Link de la transmisión')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Presencial y virtual'));
    expect(screen.getByLabelText('Aula o espacio')).toHaveValue('');
    expect(screen.getByLabelText('Link de la transmisión')).toBeInTheDocument();
  });

  it('publishes a virtual evento without a place', async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidEvent(user);
    await user.click(screen.getByLabelText('Virtual'));
    await user.type(
      screen.getByLabelText('Link de la transmisión'),
      'https://meet.example.com/git',
    );
    await user.click(publish());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const [input] = onSubmit.mock.calls[0];
    expect(input).toMatchObject({ modality: 'VIRTUAL', onlineUrl: 'https://meet.example.com/git' });
    expect(input).not.toHaveProperty('place');
  });

  it('requires the confirmation before publishing', async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidEvent(user, { confirm: false });
    await user.click(publish());

    expect(
      await screen.findByText(
        'Confirmá que es un evento real y relacionado con la vida universitaria.',
      ),
    ).toBeInTheDocument();
    const confirmation = screen.getByRole('checkbox', {
      name: 'Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.',
    });
    expect(confirmation).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(confirmation);
    await user.click(publish());
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('says a new event is published at once, and links to the normas', () => {
    renderForm();

    const publication = screen.getByRole('region', { name: 'Publicación' });
    expect(within(publication).getByText(/Se publica al instante\./)).toBeInTheDocument();
    expect(within(publication).getByText(/no significa que sea correcto/)).toBeInTheDocument();
    expect(within(publication).getByRole('link', { name: 'normas' })).toHaveAttribute(
      'href',
      '/normas',
    );
    expect(
      screen.getByText(/DevsProject no toma inscripciones ni cobra entradas\./),
    ).toBeInTheDocument();
    expect(screen.getByText('Informativo: lo controla el organizador.')).toBeInTheDocument();
  });

  it('does not promise immediate publication when editing', () => {
    renderForm({ formLabel: 'Editar evento', submitLabel: 'Guardar cambios' });

    const publication = screen.getByRole('region', { name: 'Publicación' });
    expect(within(publication).queryByText(/Se publica al instante/)).not.toBeInTheDocument();
    expect(within(publication).getByText(/se puede reportar/)).toBeInTheDocument();
  });

  it('hands every field, with the fechas on the Jujuy clock, and the flyers in order', async () => {
    const user = userEvent.setup();
    renderForm();

    const cover = flyer('portada.png');
    const second = flyer('segunda.jpg', 'image/jpeg');
    await user.upload(screen.getByLabelText('Agregar imagen'), [cover, second]);
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: 'Agregar otra fecha' }));
    const second_day = jujuyDay(14);
    await fillFecha(user, 2, { date: second_day, start: '10:00' });
    await user.type(screen.getByLabelText('Link de inscripción'), 'https://forms.example.com/git');
    await user.type(screen.getByLabelText('Cupo'), '40');
    await user.click(screen.getByLabelText('Con costo'));
    await user.type(screen.getByLabelText('Precio'), '$500 la entrada');
    await user.click(publish());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      {
        title: 'Taller de Git',
        description: DESCRIPTION,
        category: 'WORKSHOP',
        facultyId: FI.id,
        audience: 'OPEN',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        registrationUrl: 'https://forms.example.com/git',
        capacity: 40,
        isFree: false,
        priceNote: '$500 la entrada',
        dates: [
          {
            startsAt: `${jujuyDay(7)}T17:30:00-03:00`,
            endsAt: `${jujuyDay(7)}T20:30:00-03:00`,
          },
          { startsAt: `${second_day}T10:00:00-03:00` },
        ],
        confirmed: true,
      },
      [cover, second],
    );
  });

  it('previews the card with the generated cover, and with the first flyer once added', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Nombre del evento'), 'Taller de Git');
    await user.click(screen.getByLabelText('Taller'));
    expect(
      within(preview()).getByRole('img', { name: 'Portada generada: Taller de Git' }),
    ).toBeInTheDocument();
    expect(within(preview()).getByText('Taller')).toBeInTheDocument();
    expect(within(preview()).getByText('Nuevo · 0 interesados')).toBeInTheDocument();

    await user.upload(screen.getByLabelText('Agregar imagen'), flyer('portada.png'));
    expect(within(preview()).getByRole('img', { name: 'Flyer de Taller de Git' })).toHaveAttribute(
      'src',
      'blob:preview-1',
    );
    expect(
      within(preview()).queryByRole('img', { name: /Portada generada/ }),
    ).not.toBeInTheDocument();
  });

  it('starts from the initial values it is given', () => {
    renderForm({
      initialValues: { ...EMPTY_EVENT_VALUES, title: 'Taller de Git', modality: 'VIRTUAL' },
    });

    expect(screen.getByLabelText('Nombre del evento')).toHaveValue('Taller de Git');
    expect(screen.getByLabelText('Virtual')).toBeChecked();
    expect(screen.queryByLabelText('Aula o espacio')).not.toBeInTheDocument();
  });

  it.each<[string, FormProps]>([
    ['initial', { initialValues: { ...EMPTY_EVENT_VALUES, facultyId: FI.id } }],
    ['restored', { restoredValues: { ...EMPTY_EVENT_VALUES, facultyId: FI.id } }],
  ])('shows the %s facultad once the facultad list loads after the form', async (_case, values) => {
    const { rerender } = renderForm({ faculties: [], ...values });

    rerender(form({ faculties: [FI], ...values }));

    await screen.findByRole('option', { name: FI.label });
    expect(screen.getByLabelText('Facultad')).toHaveValue(FI.id);
  });

  describe('fechas', () => {
    it('focuses the first invalid fecha input and announces its error when only a fecha fails', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: validValues([{ date: jujuyDay(-1), startTime: '17:30', endTime: '' }]),
      });

      await user.click(publish());

      await waitFor(() => expect(within(fecha(1)).getByLabelText('Día')).toHaveFocus());
      expect(screen.getByRole('alert')).toHaveTextContent(
        'La fecha 1 tiene que empezar en el futuro.',
      );
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('focuses the invalid fecha input that comes first in the form', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: validValues([
          { date: jujuyDay(7), startTime: '17:30', endTime: '' },
          { date: jujuyDay(8), startTime: '20:00', endTime: '20:00' },
          { date: jujuyDay(-1), startTime: '17:30', endTime: '' },
        ]),
      });

      await user.click(publish());

      await waitFor(() => expect(within(fecha(2)).getByLabelText('Termina')).toHaveFocus());
      expect(within(fecha(2)).getByRole('alert')).toHaveTextContent(
        'La fecha 2 tiene que terminar después de empezar.',
      );
      expect(within(fecha(3)).getByRole('alert')).toHaveTextContent(
        'La fecha 3 tiene que empezar en el futuro.',
      );
    });

    it('keeps focusing an earlier invalid field when a fecha fails too', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: {
          ...validValues([{ date: jujuyDay(-1), startTime: '17:30', endTime: '' }]),
          title: 'Git',
        },
      });

      await user.click(publish());

      await waitFor(() => expect(screen.getByLabelText('Nombre del evento')).toHaveFocus());
    });

    it('focuses an invalid fecha before a later invalid field', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: {
          ...validValues([{ date: jujuyDay(-1), startTime: '17:30', endTime: '' }]),
          confirmed: false,
        },
      });

      await user.click(publish());

      await waitFor(() => expect(within(fecha(1)).getByLabelText('Día')).toHaveFocus());
    });

    it('focuses an earlier invalid field over a later one when every fecha is valid', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: {
          ...validValues([{ date: jujuyDay(7), startTime: '17:30', endTime: '' }]),
          title: 'Git',
          confirmed: false,
        },
      });

      await user.click(publish());

      await waitFor(() => expect(screen.getByLabelText('Nombre del evento')).toHaveFocus());
    });

    it('focuses the first field of the form when everything is missing', async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(publish());

      await waitFor(() => expect(screen.getByLabelText('Nombre del evento')).toHaveFocus());
    });

    it('announces a fecha error only after a submit attempt', async () => {
      const user = userEvent.setup();
      renderForm();

      await user.type(within(fecha(1)).getByLabelText('Día'), jujuyDay(7));
      await user.tab();

      expect(within(fecha(1)).getByLabelText('Empieza')).toHaveFocus();
      const error = await within(fecha(1)).findByText('Indicá a qué hora empieza la fecha 1.');
      expect(within(fecha(1)).queryByRole('alert')).not.toBeInTheDocument();
      expect(within(fecha(1)).getByLabelText('Empieza')).toHaveAttribute(
        'aria-describedby',
        error.id,
      );

      await user.click(publish());

      expect(await within(fecha(1)).findByRole('alert')).toHaveTextContent(
        'Indicá a qué hora empieza la fecha 1.',
      );
    });

    it('ends a fecha the next day when its end is earlier than its start', async () => {
      const user = userEvent.setup();
      const day = jujuyDay(7);
      await renderWithFaculty({
        initialValues: validValues([{ date: day, startTime: '22:00', endTime: '02:00' }]),
      });

      expect(within(fecha(1)).getByText('Termina el día siguiente')).toBeInTheDocument();
      await user.click(publish());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0][0].dates).toEqual([
        { startsAt: `${day}T22:00:00-03:00`, endsAt: `${jujuyDay(8)}T02:00:00-03:00` },
      ]);
    });

    it('rolls an overnight fecha on the 31st over to the 1st of the next month', async () => {
      const user = userEvent.setup();
      const day = nextThirtyFirst();
      const [year, month] = day.split('-').map(Number);
      const first =
        month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      await renderWithFaculty({
        initialValues: validValues([{ date: day, startTime: '23:00', endTime: '01:00' }]),
      });

      await user.click(publish());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0][0].dates).toEqual([
        { startsAt: `${day}T23:00:00-03:00`, endsAt: `${first}T01:00:00-03:00` },
      ]);
    });

    it('refuses a fecha that ends when it starts, without the next-day hint', async () => {
      const user = userEvent.setup();
      await renderWithFaculty({
        initialValues: validValues([{ date: jujuyDay(7), startTime: '20:00', endTime: '20:00' }]),
      });

      await user.click(publish());

      expect(
        await within(fecha(1)).findByText('La fecha 1 tiene que terminar después de empezar.'),
      ).toBeInTheDocument();
      expect(within(fecha(1)).queryByText('Termina el día siguiente')).not.toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it('shows keyboard focus on the Modalidad, audience and Costo radios', () => {
    renderForm();

    for (const label of ['Presencial', 'Virtual', 'Abierto a todos', 'Gratis', 'Con costo']) {
      const radio = screen.getByLabelText(label);
      expect(radio).toHaveClass('peer', 'sr-only');
      expect(radio.nextElementSibling).toHaveClass(
        'peer-focus-visible:ring-[3px]',
        'peer-focus-visible:ring-ring',
      );
    }
  });

  describe('local draft', () => {
    const saveDraft = () => screen.getByRole('button', { name: 'Guardar borrador' });

    it('offers «Guardar borrador» only where the page keeps drafts', () => {
      renderForm();

      expect(screen.queryByRole('button', { name: 'Guardar borrador' })).not.toBeInTheDocument();
    });

    it('hands what is typed to the draft without validating or publishing it', async () => {
      const user = userEvent.setup();
      const onSaveDraft = vi.fn(() => true);
      renderForm({ onSaveDraft });

      await user.type(screen.getByLabelText('Nombre del evento'), 'Taller de Git');
      await user.click(saveDraft());

      expect(onSaveDraft).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Taller de Git', description: '' }),
      );
      expect(screen.getByText('Borrador guardado')).toBeInTheDocument();
      expect(screen.queryByText('Elegí el tipo de evento.')).not.toBeInTheDocument();
      expect(screen.queryByText(/Escribí una descripción/)).not.toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText('Nombre del evento'), ' avanzado');
      expect(screen.queryByText('Borrador guardado')).not.toBeInTheDocument();
    });

    it('says when the browser could not keep the draft', async () => {
      const user = userEvent.setup();
      renderForm({ onSaveDraft: () => false });

      await user.click(saveDraft());

      expect(
        screen.getByText('No se pudo guardar el borrador en este navegador.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Borrador guardado')).not.toBeInTheDocument();
    });

    it('fills in restored values, keeping the flyers already added', async () => {
      const user = userEvent.setup();
      const { rerender } = renderForm();
      await user.upload(screen.getByLabelText('Agregar imagen'), flyer('portada.png'));

      rerender(
        form({
          restoredValues: { ...EMPTY_EVENT_VALUES, title: 'Taller de Git', modality: 'VIRTUAL' },
        }),
      );

      expect(await screen.findByDisplayValue('Taller de Git')).toBeInTheDocument();
      expect(screen.getByLabelText('Virtual')).toBeChecked();
      expect(
        within(preview()).getByRole('img', { name: 'Flyer de Taller de Git' }),
      ).toBeInTheDocument();
    });
  });
});
