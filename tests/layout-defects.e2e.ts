import { afterAll, describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

import {
  disconnect,
  seedFaculty,
  seedHelpful,
  seedMaterial,
  seedSubject,
} from './support/seed-e2e.ts';

/** The right edge of the widest element the page paints outside the viewport, if any. */
function widestOverflow() {
  const width = document.documentElement.clientWidth;
  let widest = width;
  for (const element of document.querySelectorAll('main *')) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.right <= widest) continue;
    // Text cut by an ancestor that hides its overflow (an ellipsis) is not a layout overflow.
    let clipped = false;
    for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowX !== 'visible' && parent.getBoundingClientRect().right <= width + 1) {
        clipped = true;
        break;
      }
    }
    if (!clipped) widest = box.right;
  }
  return Math.round(widest);
}

describe('layout defects', () => {
  afterAll(async () => {
    await disconnect();
  });

  test('a materia with long material titles fits a 390px screen', async ({ app, browser, screen }) => {
    const faculty = await seedFaculty();
    const code = `ui-${faculty.tag}-largo`.toLowerCase();
    const subject = await seedSubject(faculty.facultyId, `Materia larga ${faculty.tag}`, code);
    // Long titles in «Más útiles este cuatrimestre» used to widen the page past the screen.
    for (const title of [
      'Parcial 1 resuelto con devolucion completa de la catedra y ejercicios extra',
      'Resumen de las unidades 1 a 4 con punteros listas y recursividad explicada',
    ]) {
      const material = await seedMaterial(subject.id, title);
      await seedHelpful(material.id);
    }

    await browser.setViewport({ width: 390, height: 844 });
    await app.open(`/materias/${code}`);
    await expect(screen.getByRole('heading', { name: /Más útiles/ })).toBeVisible();

    expect(await browser.evaluate(widestOverflow)).toBeLessThanOrEqual(390);
  });

  test('the Experiencias note does not cover the cat illustration', async ({ app, browser, screen }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/experiencias');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible();

    const overlap = await browser.evaluate(() => {
      const image = document.querySelector('img[src="/assets/hero-experiencias.png"]');
      const note = image?.parentElement?.querySelector('span');
      if (!image || !note) return null;
      const a = image.getBoundingClientRect();
      const b = note.getBoundingClientRect();
      return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
        Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    });
    expect(overlap).toBe(0);
  });
});
