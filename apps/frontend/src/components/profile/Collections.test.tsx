import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Collections } from './Collections';
import * as client from '@/lib/material-collections-client';
import { PRIVATE_MATERIALS_CHANGED } from '@/lib/private-materials-events';

vi.mock('@/lib/material-collections-client', () => ({
  getCollections: vi.fn(),
  getCollection: vi.fn(),
  getCollectionCandidates: vi.fn(),
  createCollection: vi.fn(),
  renameCollection: vi.fn(),
  deleteCollection: vi.fn(),
  addCollectionMaterial: vi.fn(),
  removeCollectionMaterial: vi.fn(),
}));
const collection: client.MaterialCollection = {
  id: 'c1',
  name: 'Grafos y árboles',
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-08T12:00:00Z',
  resourceCount: 0,
};
const meta = { page: 1, limit: 6, total: 0, totalPages: 0 };
const material = {
  id: 'm1',
  title: 'Parcial de grafos',
  subject: { id: 's1', name: 'Álgebra', code: 'ALG' },
  resourceType: 'PARCIAL',
  academicYear: 2026,
  helpfulCount: 2,
  savedAt: '2026-12-08T12:00:00Z',
} as const;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-08T14:00:00Z').getTime());
  vi.mocked(client.getCollections).mockResolvedValue({
    data: [collection],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
  vi.mocked(client.getCollection).mockResolvedValue({ collection, data: [], meta });
  vi.mocked(client.addCollectionMaterial).mockImplementation(async () => {
    window.dispatchEvent(new Event(PRIVATE_MATERIALS_CHANGED));
  });
  vi.mocked(client.removeCollectionMaterial).mockImplementation(async () => {
    window.dispatchEvent(new Event(PRIVATE_MATERIALS_CHANGED));
  });
  vi.mocked(client.getCollectionCandidates).mockResolvedValue({
    data: [{ ...material, inCollection: false } as unknown as client.CollectionCandidate],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
});

it('creates a named private collection, opens its editor and restores focus to its real card on Escape', async () => {
  vi.mocked(client.getCollections).mockResolvedValueOnce({ data: [], meta });
  vi.mocked(client.createCollection).mockResolvedValue(collection);
  render(<Collections />);
  const firstCollection = await screen.findByRole('button', { name: 'Crear mi primera colección' });
  await userEvent.click(firstCollection);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(firstCollection).toHaveFocus());
  await userEvent.click(firstCollection);
  const name = screen.getByRole('textbox', { name: 'Nombre de la colección' });
  await userEvent.type(name, '  Grafos y árboles  ');
  await userEvent.click(screen.getByRole('button', { name: 'Crear colección' }));
  expect(client.createCollection).toHaveBeenCalledWith('Grafos y árboles');
  await screen.findByRole('dialog', { name: collection.name });
  expect(screen.getByText('Esta colección está vacía')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Buscar materiales' }));
  expect(screen.getByRole('textbox', { name: 'Buscar materiales' })).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(
    screen.getByRole('button', { name: /Grafos y árboles 0 recursos disponibles/ }),
  ).toHaveFocus();
});

it('renames, searches, adds, removes and confirms deletion without claiming bookmark or source deletion', async () => {
  render(<Collections />);
  await userEvent.click(await screen.findByRole('button', { name: /Grafos y árboles/ }));
  const input = screen.getByRole('textbox', { name: 'Nombre de la colección' });
  await userEvent.clear(input);
  await userEvent.type(input, 'Final de grafos');
  vi.mocked(client.renameCollection).mockResolvedValue({ name: 'Final de grafos' });
  await userEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));
  await screen.findByRole('dialog', { name: 'Final de grafos' });
  expect(client.renameCollection).toHaveBeenCalledWith('c1', 'Final de grafos');
  await userEvent.type(screen.getByRole('textbox', { name: 'Buscar materiales' }), 'grafos');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  await waitFor(() =>
    expect(client.getCollectionCandidates).toHaveBeenLastCalledWith('c1', {
      search: 'grafos',
      page: 1,
    }),
  );
  vi.mocked(client.getCollection).mockResolvedValue({
    collection: { ...collection, resourceCount: 1 },
    data: [material],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
  vi.mocked(client.getCollectionCandidates).mockResolvedValue({
    data: [{ ...material, inCollection: true } as unknown as client.CollectionCandidate],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
  await userEvent.click(
    await screen.findByRole('button', { name: 'Agregar a Final de grafos: Parcial de grafos' }),
  );
  expect(client.addCollectionMaterial).toHaveBeenCalledWith('c1', 'm1');
  await screen.findByText('Material agregado a la colección y a Guardados.');
  expect(
    await screen.findByRole('button', { name: 'Agregada a Final de grafos: Parcial de grafos' }),
  ).toBeDisabled();
  expect(screen.getByRole('heading', { name: 'En esta colección' })).toHaveFocus();
  const items = screen.getByRole('region', { name: 'En esta colección' });
  await within(items).findByRole('link', { name: material.title });
  expect(within(items).getByText('1 recurso disponible')).toBeInTheDocument();
  vi.mocked(client.getCollection).mockResolvedValue({ collection, data: [], meta });
  vi.mocked(client.getCollectionCandidates).mockResolvedValue({
    data: [{ ...material, inCollection: false } as unknown as client.CollectionCandidate],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
  await userEvent.click(
    within(items).getByRole('button', { name: 'Quitar de la colección: Parcial de grafos' }),
  );
  await screen.findByText('Material quitado de esta colección. Sigue en Guardados.');
  expect(
    await screen.findByRole('button', { name: 'Agregar a Final de grafos: Parcial de grafos' }),
  ).toBeEnabled();
  expect(client.removeCollectionMaterial).toHaveBeenCalledWith('c1', 'm1');
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'En esta colección' })).toHaveFocus(),
  );
  const deleteTrigger = screen.getByRole('button', { name: 'Eliminar colección' });
  await userEvent.click(deleteTrigger);
  expect(deleteTrigger).toHaveFocus();
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar eliminación' }));
  expect(deleteTrigger).toHaveFocus();
  await userEvent.click(deleteTrigger);
  expect(screen.getByText(/Sus materiales siguen en Guardados y no se borran/)).toBeInTheDocument();
  expect(client.deleteCollection).not.toHaveBeenCalled();
  vi.mocked(client.getCollections).mockResolvedValue({ data: [], meta });
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(client.deleteCollection).toHaveBeenCalledWith('c1');
  expect(await screen.findByText('Todavía no tenés colecciones')).toBeInTheDocument();
});

it('does not turn a failed collection read into zero and retries independently', async () => {
  vi.mocked(client.getCollections).mockRejectedValueOnce(new Error('offline'));
  render(<Collections />);
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar Colecciones');
  expect(screen.queryByText('Todavía no tenés colecciones')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar Colecciones' }));
  expect(
    await screen.findByRole('button', { name: /Grafos y árboles 0 recursos disponibles/ }),
  ).toHaveTextContent('Actualizada hoy');
});

it('keeps the entered name after creation fails and does not invent a new card', async () => {
  vi.mocked(client.createCollection).mockRejectedValue(new Error('offline'));
  render(<Collections />);
  await userEvent.click(await screen.findByRole('button', { name: 'Nueva colección' }));
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Nombre de la colección' }),
    'Examen pendiente',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Crear colección' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos crear la colección');
  expect(screen.getByRole('textbox', { name: 'Nombre de la colección' })).toHaveValue(
    'Examen pendiente',
  );
  expect(
    screen.queryByRole('button', { name: /Examen pendiente.*recursos/ }),
  ).not.toBeInTheDocument();
});

it('keeps failed membership removals visible, reports errors and retries search without fabricating results', async () => {
  vi.mocked(client.getCollection).mockResolvedValue({
    collection: { ...collection, resourceCount: 1 },
    data: [material],
    meta: { ...meta, total: 1, totalPages: 1 },
  });
  vi.mocked(client.removeCollectionMaterial).mockRejectedValue(new Error('offline'));
  vi.mocked(client.getCollectionCandidates)
    .mockResolvedValue({
      data: [{ ...material, inCollection: true } as unknown as client.CollectionCandidate],
      meta: { ...meta, total: 1, totalPages: 1 },
    })
    .mockRejectedValueOnce(new Error('offline'));
  render(<Collections />);
  await userEvent.click(await screen.findByRole('button', { name: /Grafos y árboles/ }));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Quitar de la colección: Parcial de grafos' }),
  );
  expect(await screen.findByText(/No pudimos guardar el cambio/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: material.title })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar materiales para agregar' }));
  expect(
    await screen.findByRole('button', { name: 'Agregada a Grafos y árboles: Parcial de grafos' }),
  ).toBeDisabled();
  vi.mocked(client.getCollectionCandidates).mockResolvedValue({ data: [], meta });
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  await screen.findByText('No encontramos materiales');
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar búsqueda' }));
  expect(screen.getByRole('textbox', { name: 'Buscar materiales' })).toHaveFocus();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
