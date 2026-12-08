import { afterAll, describe, test } from "@e2e-dev/web";
import { credentials, expect } from "e2e";
import { disconnect, seedFaculty, seedSubject } from "./support/seed-e2e.ts";

test.setup(
  "signs in for contribution",
  { sessions: ["upload-admin"] },
  async ({ app, screen, session, browser }) => {
    const admin = credentials.user("admin");
    await app.open("/auth/login");
    await screen.getByLabel("Email").fill(admin.username);
    await screen.getByLabel("Contraseña").fill(admin.password);
    await screen.getByRole("button", "Iniciar sesión").tap();
    await expect(browser).toHaveURL("/");
    await session.save("upload-admin");
  },
);

describe("material contribution dialog", { session: "upload-admin" }, () => {
  afterAll(disconnect);

  test("intercepts header links, traps focus and restores the real originating page", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open("/universidades");
    const upload = screen
      .getByRole("banner")
      .getByRole("link", "Subir material");
    await upload.tap();
    await expect(screen.getByRole("dialog", "Subir material")).toBeVisible();
    expect(
      await browser.evaluate(() =>
        Boolean(
          document.querySelector("main h1")?.textContent?.includes("Elegí tu"),
        ),
      ),
    ).toBe(true);
    await browser.keyboard.press("Shift+Tab");
    expect(
      await browser.evaluate(() =>
        Boolean(
          document
            .querySelector('[role="dialog"]')
            ?.contains(document.activeElement),
        ),
      ),
    ).toBe(true);
    await browser.keyboard.press("Escape");
    await expect(browser).toHaveURL("/universidades");
    // Dismissal restores focus on the next animation frame, after the URL changes.
    await expect
      .poll(() =>
        browser.evaluate(() => document.activeElement?.textContent?.trim()),
      )
      .toBe("Subir material");
    await browser.forward();
    await expect(screen.getByRole("dialog", "Subir material")).toBeVisible();
    await screen.getByRole("button", "Cerrar", { exact: true }).tap();
    await expect(browser).toHaveURL("/universidades");
    await upload.tap();
    await screen.getByRole("button", "Cancelar", { exact: true }).tap();
    await expect(browser).toHaveURL("/universidades");
  });

  test("opens from the home BottomBar and dismisses back to home", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/");
    await screen
      .getByRole("navigation", "Secciones")
      .getByRole("link", "Subir material")
      .tap();
    await expect(screen.getByRole("dialog", "Subir material")).toBeVisible();
    await screen.getByRole("button", "Cerrar", { exact: true }).tap();
    await expect(browser).toHaveURL("/");
  });

  test("retains a linked subject on direct load and reload; changing faculty clears it", async ({
    app,
    browser,
    screen,
  }) => {
    const first = await seedFaculty();
    const second = await seedFaculty();
    const firstName = `Materia primera ${first.tag}`;
    const secondName = `Materia segunda ${second.tag}`;
    const subject = await seedSubject(
      first.facultyId,
      firstName,
      `ui-${first.tag}-upload`.toLowerCase(),
    );
    await seedSubject(
      second.facultyId,
      secondName,
      `ui-${second.tag}-upload`.toLowerCase(),
    );
    const href = `/materiales/nuevo?subjectId=${subject.id}`;
    await app.open(href);
    await expect(screen.getByRole("radio", firstName)).toBeChecked();
    await browser.reload();
    await expect(screen.getByRole("radio", firstName)).toBeChecked();
    await screen
      .getByRole("combobox", "Universidad y facultad")
      .selectOption({ value: second.facultyId });
    await expect(screen.getByRole("radio", secondName)).toBeVisible();
    await expect(screen.getByRole("radio", secondName)).not.toBeChecked();
    await expect(screen.getByRole("radio", firstName)).not.toBeVisible();
    await screen.getByRole("button", "Cerrar", { exact: true }).tap();
    await expect(browser).toHaveURL("/universidades");
  });

  test("opens from a subject as a mobile full-screen sheet above its background navigation", async ({
    app,
    browser,
    screen,
  }) => {
    const faculty = await seedFaculty();
    const name = `Materia móvil ${faculty.tag}`;
    const code = `ui-${faculty.tag}-sheet`.toLowerCase();
    await seedSubject(faculty.facultyId, name, code);
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(`/materias/${code}`);
    await screen
      .getByRole("main")
      .getByRole("link", "Subir material", { exact: true })
      .first()
      .tap();
    await expect(screen.getByRole("dialog", "Subir material")).toBeVisible();
    await expect(
      screen
        .getByRole("dialog", "Subir material")
        .getByText(name, { exact: true })
        .first(),
    ).toBeVisible();
    const geometry = await browser.evaluate(() => {
      const dialog = document
        .querySelector('[role="dialog"]')!
        .getBoundingClientRect();
      const publish = [...document.querySelectorAll("button")]
        .find((button) => button.textContent?.includes("Publicar material"))!
        .getBoundingClientRect();
      return {
        x: dialog.x,
        y: dialog.y,
        width: dialog.width,
        height: dialog.height,
        publishBottom: publish.bottom,
      };
    });
    expect({
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      height: geometry.height,
    }).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    expect(geometry.publishBottom).toBeLessThanOrEqual(844);
    expect(geometry.publishBottom).toBeGreaterThan(750);
    await browser.keyboard.press("Escape");
    await expect(browser).toHaveURL(`/materias/${code}`);
  });
});

describe("signed-out contribution link", () => {
  test("keeps subjectId through login and can dismiss the returned dialog", async ({
    app,
    browser,
    screen,
  }) => {
    const faculty = await seedFaculty();
    const name = `Materia login ${faculty.tag}`;
    const subject = await seedSubject(
      faculty.facultyId,
      name,
      `ui-${faculty.tag}-login`.toLowerCase(),
    );
    await app.open(`/materiales/nuevo?subjectId=${subject.id}`);
    await expect(screen.getByLabel("Email")).toBeVisible();
    const admin = credentials.user("admin");
    await screen.getByLabel("Email").fill(admin.username);
    await screen.getByLabel("Contraseña").fill(admin.password);
    await screen.getByRole("button", "Iniciar sesión").tap();
    await expect(screen.getByRole("dialog", "Subir material")).toBeVisible();
    await expect(screen.getByRole("radio", name)).toBeChecked();
    expect(
      await browser.evaluate(() =>
        Boolean(
          document
            .querySelector("[class*=fallback] h1")
            ?.textContent?.includes("Elegí tu"),
        ),
      ),
    ).toBe(true);
    await browser.keyboard.press("Escape");
    await expect(browser).toHaveURL("/universidades");
  });
});
