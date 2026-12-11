import { afterAll, describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

import {
  disconnect,
  seedFaculty,
  seedHelpful,
  seedMaterial,
  seedSubject,
} from "./support/seed-e2e.ts";

/** The right edge of the widest element the page paints outside the viewport, if any. */
function widestOverflow() {
  const width = document.documentElement.clientWidth;
  let widest = width;
  for (const element of document.querySelectorAll("main *")) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.right <= widest) continue;
    // Text cut by an ancestor that hides its overflow (an ellipsis) is not a layout overflow.
    let clipped = false;
    for (
      let parent = element.parentElement;
      parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      if (
        getComputedStyle(parent).overflowX !== "visible" &&
        parent.getBoundingClientRect().right <= width + 1
      ) {
        clipped = true;
        break;
      }
    }
    if (!clipped) widest = box.right;
  }
  return Math.round(widest);
}

describe("layout defects", () => {
  afterAll(async () => {
    await disconnect();
  });

  test("a materia with long material titles fits a 390px screen", async ({
    app,
    browser,
    screen,
  }) => {
    const faculty = await seedFaculty();
    const code = `ui-${faculty.tag}-largo`.toLowerCase();
    const subject = await seedSubject(
      faculty.facultyId,
      `Materia larga ${faculty.tag}`,
      code,
    );
    // Long titles in «Más útiles este cuatrimestre» used to widen the page past the screen.
    for (const title of [
      "Parcial 1 resuelto con devolucion completa de la catedra y ejercicios extra",
      "Resumen de las unidades 1 a 4 con punteros listas y recursividad explicada",
    ]) {
      const material = await seedMaterial(subject.id, title);
      await seedHelpful(material.id);
    }

    await browser.setViewport({ width: 390, height: 844 });
    await app.open(`/materias/${code}`);
    await expect(
      screen.getByRole("heading", { name: /Más útiles/ }),
    ).toBeVisible();

    expect(await browser.evaluate(widestOverflow)).toBeLessThanOrEqual(390);
  });

  test("the Experiencias note does not cover the cat illustration", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open("/experiencias");
    await expect(screen.getByRole("heading", { level: 1 })).toBeVisible();

    const overlap = await browser.evaluate(() => {
      const image = Array.from(
        document.querySelectorAll('img[src="/assets/hero-experiencias.png"]'),
      ).find((element) => element.getBoundingClientRect().width > 0);
      const note = image?.parentElement?.querySelector("span");
      if (!image || !note) return null;
      const a = image.getBoundingClientRect();
      const b = note.getBoundingClientRect();
      return (
        Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
        Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      );
    });
    expect(overlap).toBe(0);
  });

  for (const path of ["/experiencias", "/clasificados"]) {
    test(`${path} keeps its compact mobile hero and search in the first viewport`, async ({
      app,
      browser,
      screen,
    }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await app.open(path);
      await expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        browser.locator('[data-slot="mobile-discovery-hero"] img'),
      ).toBeVisible();

      const geometry = await browser.evaluate(() => {
        const art = document.querySelector(
          '[data-slot="mobile-discovery-hero"]',
        );
        const search = document.querySelector('[role="search"]');
        return {
          artHeight: art?.getBoundingClientRect().height ?? 0,
          searchBottom: search?.getBoundingClientRect().bottom ?? Infinity,
          width: document.documentElement.scrollWidth,
        };
      });
      expect(geometry.artHeight).toBe(112);
      expect(geometry.searchBottom).toBeLessThanOrEqual(783);
      expect(geometry.width).toBeLessThanOrEqual(390);
    });
  }

  test("classified filter labels and controls stay aligned when the faculty catalog fails", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await browser.route("**/institutions", (route) =>
      route.fulfill({ status: 503, json: { message: "Catalog unavailable" } }),
    );
    await app.open("/clasificados?tab=tutoring");
    await screen.getByRole("button", { name: "Mostrar filtros" }).click();
    await expect(
      screen.getByText("No pudimos cargar las facultades."),
    ).toBeVisible();

    const geometry = await browser.evaluate(() => {
      const form = document.getElementById("classifieds-filters");
      const tops = (selector: string) =>
        Array.from(form?.querySelectorAll(selector) ?? []).map(
          (element) => element.getBoundingClientRect().top,
        );
      return {
        labels: tops("label"),
        controls: tops('select,input[role="combobox"],input[type="number"],button[type="submit"]'),
      };
    });
    expect(geometry.labels.length).toBe(6);
    expect(geometry.controls.length).toBe(7);
    expect(Math.max(...geometry.labels) - Math.min(...geometry.labels)).toBe(0);
    expect(
      Math.max(...geometry.controls) - Math.min(...geometry.controls),
    ).toBe(0);
  });
});
