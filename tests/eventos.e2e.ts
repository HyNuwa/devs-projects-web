import { afterAll, describe, test } from '@e2e-dev/web';
import { credentials, expect } from 'e2e';

import {
  type EventAccount,
  EVENT_ACCOUNTS,
  type EventosScope,
  inDays,
  jujuyDateTimeLabel,
  jujuyDayIn,
  jujuyDayKey,
  openEventosScope,
  seedEventAccount,
  weekendFechas,
} from './support/eventos-e2e.ts';
import { disconnect } from './support/seed-e2e.ts';

const AUTHOR: EventAccount = 'event-author';
const STUDENT: EventAccount = 'event-student';

/** The Crear evento confirmation, as the form labels its checkbox. */
const CONFIRMATION =
  'Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.';

const SIGN_IN_TITLES: Record<EventAccount, string> = {
  'event-author': 'signs in as the eventos author',
  'event-student': 'signs in as the second student',
};

for (const account of [AUTHOR, STUDENT]) {
  test.setup(
    SIGN_IN_TITLES[account],
    { sessions: [account] },
    async ({ app, screen, session, browser }) => {
      try {
        await seedEventAccount(account);
      } finally {
        await disconnect();
      }
      const user = credentials.user(account);
      await app.open('/auth/login');
      await screen.getByLabel('Email').fill(user.username);
      await screen.getByLabel('Contraseña').fill(user.password);
      await screen.getByRole('button', 'Iniciar Sesión').tap();
      await expect(browser).toHaveURL('/');
      await session.save(account);
    },
  );
}

/** A universidad, facultad and carrera of their own for each test, cleaned up after it. */
const eventosTest = test.extend<{ eventos: EventosScope }>({
  // eslint-disable-next-line no-empty-pattern
  eventos: async ({}, use) => {
    const scope = await openEventosScope();
    await use(scope);
    await scope.cleanup();
  },
});

describe('eventos', () => {
  afterAll(async () => {
    await disconnect();
  });

  eventosTest(
    'publishes an evento that the listing and its ficha show',
    { session: AUTHOR },
    async ({ app, browser, screen, eventos }) => {
      const title = `Taller de Git ${eventos.tag}`;
      const day = jujuyDayIn(3);
      await eventos.enroll(AUTHOR);
      await app.open('/eventos/nuevo');
      const form = screen.getByRole('form', 'Crear evento');
      /** Taps the visible chip of a visually hidden radio, inside its fieldset. */
      const choose = async (group: string, choice: string) => {
        await form.getByRole('group', group).getByText(choice, { exact: true }).tap();
        await expect(form.getByRole('radio', choice)).toBeChecked();
      };
      await form.getByLabel('Nombre del evento').fill(title);
      await choose('Tipo', 'Taller');
      await form
        .getByLabel('Descripción')
        .fill('Primeros pasos con Git y GitHub para la cursada, con la compu propia.');
      await form.getByLabel('Día').fill(day);
      await form.getByLabel('Empieza').fill('18:30');
      await choose('Modalidad', 'Presencial');
      await form.getByRole('option', eventos.facultyOption).waitFor({ state: 'attached' });
      await form.getByLabel('Facultad').selectOption({ label: eventos.facultyOption });
      await form.getByLabel('Aula o espacio').fill('Aula 15');
      await choose('¿Para quiénes es?', 'Toda la UNJu');
      await form.getByRole('checkbox', CONFIRMATION).check();

      await form.getByRole('button', 'Publicar evento').tap();
      await browser.waitForURL(/\/eventos\/[0-9a-f-]{36}$/, { timeout: 15_000 });
      await app.open('/eventos');
      await screen.getByRole('region', 'Próximos eventos').getByRole('link', title).tap();
      await browser.waitForURL(/\/eventos\/[0-9a-f-]{36}\?date=[0-9a-f-]{36}$/);

      await expect(screen.getByRole('heading', title, { level: 1, exact: false })).toBeVisible();
      await expect(screen.getByRole('region', 'Esta fecha', { exact: false })).toContainText(
        '18:30',
      );
      await expect(
        screen.getByRole('region', 'Dónde', { exact: false }).getByText('Aula 15'),
      ).toBeVisible();
      const organizer = screen
        .getByRole('region', 'Quién organiza', { exact: false })
        .getByRole('link', EVENT_ACCOUNTS[AUTHOR].displayName);
      await expect(organizer).toHaveAttribute(
        'href',
        `/usuarios/${EVENT_ACCOUNTS[AUTHOR].username}`,
      );
      const stored = await eventos.eventsOfFaculty();
      expect(stored).toHaveLength(1);
      const [event] = stored;
      expect(event).toMatchObject({
        authorId: await eventos.accountId(AUTHOR),
        title,
        status: 'PUBLISHED',
        category: 'WORKSHOP',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
      });
      expect(event.dates).toHaveLength(1);
      expect(jujuyDayKey(event.dates[0].startsAt)).toBe(day);
      expect(jujuyDateTimeLabel(event.dates[0].startsAt)).toBe(
        `${day.slice(8)}/${day.slice(5, 7)} a las 18:30`,
      );
      await expect(browser).toHaveURL(
        new RegExp(`/eventos/${event.id}\\?date=${event.dates[0].id}$`),
      );
    },
  );

  eventosTest(
    'raises the count when a second student marks Me interesa',
    { session: STUDENT },
    async ({ app, screen, eventos }) => {
      const event = await eventos.seedEvent({
        author: AUTHOR,
        title: `Charla de bienvenida ${eventos.tag}`,
        fechas: [{ startsAt: inDays(3) }],
        interested: 1,
      });
      await app.open(`/eventos/${event.id}`);
      const meInteresa = screen.getByRole('button', 'Me interesa', { pressed: false });
      await screen.getByText('1 interesado').waitFor();

      await meInteresa.tap();
      await screen.getByRole('button', 'Me interesa', { pressed: true }).waitFor();

      await expect(screen.getByText('2 interesados')).toBeVisible();
      await expect
        .poll(() => eventos.interestOf(event.id, STUDENT))
        .toEqual({ interestCount: 2, marks: 2, marked: true });
    },
  );

  eventosTest(
    'keeps only the weekend fechas with Fin de semana',
    { session: STUDENT },
    async ({ app, browser, screen, eventos }) => {
      const { weekend, weekday } = weekendFechas();
      const weekendTitle = `Torneo de fin de semana ${eventos.tag}`;
      const weekdayTitle = `Repaso de los lunes ${eventos.tag}`;
      await eventos.enroll(STUDENT);
      await eventos.seedEvent({ author: AUTHOR, title: weekendTitle, fechas: [weekend] });
      await eventos.seedEvent({ author: AUTHOR, title: weekdayTitle, fechas: [weekday] });
      await app.open('/eventos');
      const listing = screen.getByRole('region', 'Próximos eventos');
      await listing.getByRole('link', weekendTitle).waitFor();
      await listing.getByRole('link', weekdayTitle).waitFor();

      await screen.getByRole('group', 'Filtros').getByRole('button', 'Fin de semana').tap();
      await screen
        .getByRole('group', 'Filtros')
        .getByRole('button', 'Fin de semana', { pressed: true })
        .waitFor();

      await expect(listing.getByRole('link', weekendTitle)).toBeVisible();
      await expect(listing.getByRole('link', weekdayTitle)).toHaveCount(0);
      await expect(browser).toHaveURL(/\/eventos\?when=weekend$/);
    },
  );

  eventosTest(
    'shows the new place on the ficha after the author edits it',
    { session: AUTHOR },
    async ({ app, browser, screen, eventos }) => {
      const event = await eventos.seedEvent({
        author: AUTHOR,
        title: `Taller de Linux ${eventos.tag}`,
        fechas: [{ startsAt: inDays(4) }],
        place: 'Aula 15',
      });
      await app.open(`/eventos/${event.id}/editar`);
      const form = screen.getByRole('form', 'Editar evento');
      await form.getByLabel('Aula o espacio').waitFor();

      await form.getByLabel('Aula o espacio').fill('Aula 8');
      await form.getByRole('button', 'Guardar cambios').tap();
      await browser.waitForURL(new RegExp(`/eventos/${event.id}$`), { timeout: 15_000 });

      await expect(
        screen.getByRole('region', 'Dónde', { exact: false }).getByText('Aula 8'),
      ).toBeVisible();
      expect(await eventos.storedEvent(event.id)).toMatchObject({
        place: 'Aula 8',
        status: 'PUBLISHED',
        interestCount: 0,
      });
    },
  );
});
