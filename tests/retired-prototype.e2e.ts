import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

for (const path of ['/validacion/pixel-notebook', '/validacion/pixel-notebook/materiales']) {
  test(`${path} returns the public 404 page`, async ({ app, browser, screen }) => {
    const [response] = await Promise.all([
      browser.waitForResponse(new RegExp(`${path}$`)),
      app.open(path),
    ]);

    expect(response.status).toBe(404);
    await expect(
      screen.getByRole('heading', { level: 1, name: 'Esta página se fue a rendir y no volvió' }),
    ).toBeVisible();
  });
}
