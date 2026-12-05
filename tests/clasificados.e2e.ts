import { afterAll, test } from '@e2e-dev/web';
import { credentials, expect } from 'e2e';
import { ADMIN_EMAIL } from './support/e2e-env.ts';
import { db, disconnect, seedFaculty } from './support/seed-e2e.ts';

afterAll(disconnect);

test('publishes a sale, gates contact, saves privately and removes a paused aviso from discovery', async ({ app, browser, screen }) => {
  const { tag, facultyId } = await seedFaculty();
  const title = `Calculadora científica ${tag}`;
  const contact = `contacto-${tag.toLowerCase()}@example.test`;
  const admin = credentials.user('admin');
  const [{ created_at: createdAt }] = await db().$queryRaw<{ created_at: Date }[]>`
    SELECT created_at FROM users WHERE email = ${ADMIN_EMAIL}
  `;
  async function signIn() {
    await screen.getByLabel('Email').fill(admin.username);
    await screen.getByLabel('Contraseña').fill(admin.password);
    await screen.getByRole('button', 'Iniciar Sesión').tap();
  }

  try {
    await db().$queryRaw`
      UPDATE users SET created_at = now() - interval '30 days' WHERE email = ${ADMIN_EMAIL} RETURNING id
    `;
    await app.open('/auth/login');
    await signIn();
    await expect(browser).toHaveURL('/');
    await app.open('/clasificados/nuevo');
    await browser.setViewport({ width: 1440, height: 1840 });
    expect(await browser.evaluate(() => navigator.language)).toBe('en-US');
    await screen.getByRole('button', 'Publicar aviso').tap();
    await expect(screen.getByText('Ingresá un título.', { exact: true })).toBeVisible();
    await expect(screen.getByText('Ingresá una descripción.', { exact: true })).toBeVisible();
    await expect(screen.getByText('Elegí una facultad.', { exact: true })).toBeVisible();
    await expect(screen.getByText('Confirmá que tu aviso cumple las normas.', { exact: true })).toBeVisible();
    await browser.evaluate(() => window.scrollTo(0, 0));
    await app.screenshot('desktop-validation');
    await screen.getByLabel('Título', { exact: true }).fill(title);
    await screen.getByLabel('Descripción').fill('Calculadora con funda, funciona bien.');
    await screen.getByLabel('Facultad').selectOption({ value: facultyId });
    await screen.getByRole('group', 'Categoría').getByText('Calculadoras', { exact: true }).tap();
    await screen.getByRole('group', 'Estado').getByText('Usado', { exact: true }).tap();
    await screen.getByLabel('Precio en pesos').fill('12000');
    await screen.getByLabel('Dato de contacto').fill(contact);
    await browser.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 420;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#1e40af';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const jpeg = await (await fetch(canvas.toDataURL('image/jpeg'))).blob();
      const upload = new DataTransfer();
      upload.items.add(new File([jpeg], 'calculadora.jpg', { type: 'image/jpeg' }));
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      input.files = upload.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await screen.getByRole('checkbox', 'Confirmo que mi aviso cumple las normas.').check();
    const [published] = await Promise.all([
      browser.waitForResponse(/\/api\/v1\/classifieds$/),
      screen.getByRole('button', 'Publicar aviso').tap(),
    ]);
    if (published.status !== 201) {
      throw new Error(`JPEG publication returned ${published.status}: ${await published.text()}`);
    }
    await browser.waitForURL(/\/clasificados\/[0-9a-f-]{36}$/);
    await expect(screen.getByRole('heading', title)).toBeVisible();
    await expect(screen.getByRole('img', 'Foto 1 de 1 del aviso')).toBeVisible();
    expect(await browser.evaluate(async () => {
      const image = document.querySelector<HTMLImageElement>('img[alt="Foto 1 de 1 del aviso"]')!;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    })).toEqual([640, 420]);
    const rows = await db().$queryRaw<{ id: string }[]>`SELECT id FROM classified_notices WHERE title = ${title}`;
    const id = rows[0]?.id;
    if (!id) throw new Error('No se encontró el aviso recién publicado.');
    const detail = `/clasificados/${id}`;

    await app.open(`/clasificados?tab=items&facultyId=${facultyId}`);
    await expect(screen.getByRole('link', new RegExp(title))).toBeVisible();
    await app.screenshot('clasificados-desktop');
    await browser.setViewport({ width: 390, height: 844 });
    const mobile = screen.getByRole('navigation', 'Secciones');
    await expect(mobile.getByRole('link', 'Clasificados')).toBeVisible();
    await expect(mobile.getByRole('link', 'Eventos')).toHaveCount(0);
    await app.screenshot('clasificados-mobile');

    await browser.clearCookies();
    await app.open(detail);
    await expect(screen.getByRole('heading', title)).toBeVisible();
    await expect(screen.getByText(contact, { exact: true })).toHaveCount(0);
    await screen.getByRole('link', 'Contactar').tap();
    await browser.waitForURL(/\/auth\/login\?redirect=/);
    await signIn();
    await expect(browser).toHaveURL(detail);
    await screen.getByRole('button', 'Contactar').tap();
    await expect(screen.getByRole('link', 'Abrir Correo electrónico')).toBeVisible();
    await screen.getByRole('button', 'Guardar', { exact: true }).tap();
    await expect(screen.getByRole('button', 'Quitar de guardados')).toBeVisible();
    await app.open(`/clasificados?saved=true&facultyId=${facultyId}`);
    await expect(screen.getByRole('link', new RegExp(title))).toBeVisible();

    await app.open('/profile/me#mis-envios');
    const submission = screen.getByRole('listitem').filter({ has: screen.getByRole('heading', title) });
    await submission.getByRole('button', 'Pausar').tap();
    await expect(submission.getByText('Vendo · Pausado')).toBeVisible();
    await app.open(detail);
    await expect(screen.getByText('Aviso no disponible.')).toBeVisible();
    await app.open(`/clasificados?saved=true&facultyId=${facultyId}`);
    await expect(screen.getByText('No hay avisos con estos filtros.')).toBeVisible();
  } finally {
    await db().$queryRaw`DELETE FROM classified_notices WHERE "faculty_id" = ${facultyId}::uuid RETURNING id`;
    await db().$queryRaw`UPDATE users SET created_at = ${createdAt} WHERE email = ${ADMIN_EMAIL} RETURNING id`;
  }
});
