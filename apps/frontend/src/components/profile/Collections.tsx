'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, Folder, Plus, Trash2, X } from 'lucide-react';
import { Button, EmptyState, Input } from '@/components/ui/shadcn';
import {
  addCollectionMaterial,
  createCollection,
  deleteCollection,
  getCollection,
  getCollectionCandidates,
  getCollections,
  removeCollectionMaterial,
  renameCollection,
  type MaterialCollection,
} from '@/lib/material-collections-client';
import { PRIVATE_MATERIALS_CHANGED } from '@/lib/private-materials-events';
import { PrivateStudyDialog } from './PrivateStudyDialog';
import { ReadState, usePrivateRead } from './private-space-read';

const exactUpdatedLabel = (date: string) =>
  new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(date),
  );

function updatedLabel(date: string) {
  const formatter = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' });
  const day = formatter.format(new Date(date));
  return day === formatter.format(new Date(Date.now())) ? 'hoy' : day;
}

function Pager({
  page,
  totalPages,
  onPage,
  label,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  label: string;
}) {
  return totalPages > 1 ? (
    <nav aria-label={label} className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Anterior
      </Button>
      <span className="text-sm">
        Página {page} de {totalPages}
      </span>
      <Button variant="outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Siguiente
      </Button>
    </nav>
  ) : null;
}

function CollectionSearch({
  collection,
  busy,
  add,
}: {
  collection: MaterialCollection;
  busy: boolean;
  add: (id: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const load = useCallback(
    () => getCollectionCandidates(collection.id, { search: search || undefined, page }),
    [collection.id, search, page],
  );
  const read = usePrivateRead(load, PRIVATE_MATERIALS_CHANGED);
  return (
    <section aria-labelledby="collection-search-title" className="mt-6 border-t border-line pt-5">
      <h3 id="collection-search-title" className="text-lg font-extrabold">
        Agregar materiales
      </h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Al agregar un material, también se guarda en Guardados.
      </p>
      <form
        className="mb-4 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(draft.trim());
          setPage(1);
          read.retry();
        }}
      >
        <label className="grid min-w-0 flex-1 gap-2 text-sm font-bold">
          Buscar materiales
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={120}
            placeholder="Título o tema"
            id="collection-material-search"
          />
        </label>
        <Button type="submit">Buscar</Button>
      </form>
      <ReadState name="materiales para agregar" read={read}>
        {(data) =>
          data.data.length ? (
            <>
              <ul className="divide-y divide-line">
                {data.data.map((material) => (
                  <li key={material.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-bold break-words">{material.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{material.subject.name}</p>
                    </div>
                    <Button
                      variant="outline"
                      className={
                        material.inCollection
                          ? 'shrink-0 bg-pastel-green disabled:opacity-100'
                          : 'shrink-0'
                      }
                      aria-label={`${material.inCollection ? 'Agregada' : 'Agregar'} a ${collection.name}: ${material.title}`}
                      disabled={busy || material.inCollection}
                      onClick={() => add(material.id)}
                    >
                      {material.inCollection ? (
                        <Check aria-hidden="true" className="size-4" />
                      ) : (
                        <Plus aria-hidden="true" className="size-4" />
                      )}
                      {material.inCollection ? 'Agregada' : 'Agregar'}
                    </Button>
                  </li>
                ))}
              </ul>
              <Pager
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                onPage={(value) => {
                  setPage(value);
                  read.retry();
                }}
                label="Páginas de materiales para agregar"
              />
            </>
          ) : (
            <EmptyState
              heading="No encontramos materiales"
              description="Probá con otro título o tema. Solo se muestran materiales públicos disponibles."
              action={
                <Button
                  onClick={() => document.getElementById('collection-material-search')?.focus()}
                >
                  Cambiar búsqueda
                </Button>
              }
            />
          )
        }
      </ReadState>
    </section>
  );
}

function CollectionEditor({
  collection,
  onChanged,
  onRenamed,
  onDeleted,
  setDialogBusy,
}: {
  collection: MaterialCollection;
  onChanged: () => void;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
  setDialogBusy: (busy: boolean) => void;
}) {
  const [name, setName] = useState(collection.name);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async () => {
    const result = await getCollection(collection.id, page);
    const target = Math.max(1, Math.min(page, result.meta.totalPages));
    return target === page ? result : getCollection(collection.id, target);
  }, [collection.id, page]);
  const read = usePrivateRead(load, PRIVATE_MATERIALS_CHANGED);
  const mutate = async (action: () => Promise<unknown>, success: string, focus = false) => {
    setBusy(true);
    setDialogBusy(true);
    setError(false);
    setMessage('');
    try {
      await action();
      setMessage(success);
      read.refresh();
      onChanged();
      if (focus) heading.current?.focus();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      setDialogBusy(false);
    }
  };
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void mutate(async () => {
            await renameCollection(collection.id, name.trim());
            onRenamed(name.trim());
          }, 'Nombre actualizado.');
        }}
      >
        <label className="grid min-w-0 flex-1 gap-2 text-sm font-bold">
          Nombre de la colección
          <Input
            required
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || !name.trim()}>
          Guardar nombre
        </Button>
      </form>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-destructive-ink">
          No pudimos guardar el cambio. La vista conserva el último resultado disponible; vuelve a
          intentar.
        </p>
      ) : null}
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {message}
      </p>
      <section aria-labelledby="collection-items-title" className="mt-5">
        <h3
          ref={heading}
          id="collection-items-title"
          tabIndex={-1}
          className="rounded text-lg font-extrabold outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          En esta colección
        </h3>
        <ReadState name="la colección" read={read}>
          {(data) => (
            <>
              <p className="my-3 text-sm text-muted-foreground">
                {data.collection.resourceCount}{' '}
                {data.collection.resourceCount === 1
                  ? 'recurso disponible'
                  : 'recursos disponibles'}
              </p>
              {data.data.length ? (
                <ul className="divide-y divide-line">
                  {data.data.map((material) => (
                    <li key={material.id} className="flex items-center justify-between gap-3 py-2">
                      <Link
                        className="flex min-h-11 min-w-0 flex-1 touch-manipulation items-center rounded text-sm font-bold break-words text-link outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
                        href={`/materiales/${encodeURIComponent(material.id)}`}
                      >
                        {material.title}
                      </Link>
                      <Button
                        size="icon"
                        variant="outline"
                        disabled={busy}
                        aria-label={`Quitar de la colección: ${material.title}`}
                        onClick={() =>
                          void mutate(
                            () => removeCollectionMaterial(collection.id, material.id),
                            'Material quitado de esta colección. Sigue en Guardados.',
                            true,
                          )
                        }
                      >
                        <X aria-hidden="true" className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  heading="Esta colección está vacía"
                  description="Agregá materiales desde la búsqueda de abajo. Los que no estaban en Guardados se guardan automáticamente."
                  action={
                    <Button
                      onClick={() => document.getElementById('collection-material-search')?.focus()}
                    >
                      Buscar materiales
                    </Button>
                  }
                />
              )}
              <Pager
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                onPage={(value) => {
                  setPage(value);
                  read.retry();
                }}
                label="Páginas de esta colección"
              />
            </>
          )}
        </ReadState>
      </section>
      <CollectionSearch
        collection={collection}
        busy={busy}
        add={(id) =>
          void mutate(
            () => addCollectionMaterial(collection.id, id),
            'Material agregado a la colección y a Guardados.',
            true,
          )
        }
      />
      <div className="mt-6 border-t border-line pt-4">
        <Button
          id="delete-collection-action"
          variant="outline"
          disabled={busy}
          aria-expanded={deleting}
          aria-controls="delete-collection-confirmation"
          onClick={() => setDeleting(true)}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Eliminar colección
        </Button>
        {deleting ? (
          <div
            id="delete-collection-confirmation"
            role="group"
            aria-label="Confirmar eliminación de colección"
            className="mt-4 grid gap-3"
          >
            <p className="text-sm font-bold">
              ¿Eliminar esta colección? Sus materiales siguen en Guardados y no se borran.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDeleting(false);
                  document.getElementById('delete-collection-action')?.focus();
                }}
              >
                Cancelar eliminación
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void mutate(async () => {
                    await deleteCollection(collection.id);
                    onDeleted();
                  }, '')
                }
              >
                Confirmar eliminación
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

function CreateCollection({
  onCreated,
  setDialogBusy,
}: {
  onCreated: (collection: MaterialCollection) => void;
  setDialogBusy: (busy: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setDialogBusy(true);
    setError(false);
    try {
      onCreated(await createCollection(name.trim()));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      setDialogBusy(false);
    }
  };
  return (
    <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
      <label className="grid gap-2 text-sm font-bold">
        Nombre de la colección
        <Input
          required
          autoFocus
          value={name}
          maxLength={100}
          onChange={(event) => setName(event.target.value)}
          placeholder="Por ejemplo, Grafos y árboles"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-destructive-ink">
          No pudimos crear la colección. El nombre se conserva para volver a intentar.
        </p>
      ) : null}
      <Button type="submit" disabled={busy || !name.trim()}>
        Crear colección
      </Button>
    </form>
  );
}

export function Collections() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => getCollections(page), [page]);
  const read = usePrivateRead(load, PRIVATE_MATERIALS_CHANGED);
  const [selected, setSelected] = useState<MaterialCollection | 'new' | null>(null);
  const [newTriggerId, setNewTriggerId] = useState('new-collection');
  const openNew = (triggerId: string) => {
    setNewTriggerId(triggerId);
    setSelected('new');
  };
  const [dialogBusy, setDialogBusy] = useState(false);
  const pendingFocus = useRef(false);
  useEffect(() => {
    if (pendingFocus.current && read.state.status !== 'loading') {
      document.getElementById('collections-title')?.focus();
      pendingFocus.current = false;
    }
  }, [read.state]);
  const refresh = () => {
    setPage(1);
    read.refresh();
  };
  return (
    <section aria-labelledby="collections-title" className="mt-6">
      <h2
        id="collections-title"
        tabIndex={-1}
        className="rounded outline-none focus-visible:ring-[3px] focus-visible:ring-ring text-2xl font-extrabold tracking-tight"
      >
        Colecciones
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Organizá lo guardado por parcial, tema o materia. Solo vos podés ver tus colecciones.
      </p>
      <ReadState name="Colecciones" read={read}>
        {(data) => (
          <>
            {data.data.length === 0 ? (
              <EmptyState
                heading="Todavía no tenés colecciones"
                description="Creá una colección y reuní los materiales que quieras estudiar juntos."
                action={
                  <Button id="first-collection" onClick={() => openNew('first-collection')}>
                    Crear mi primera colección
                  </Button>
                }
              />
            ) : null}
            <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {data.data.map((collection, index) => (
                <li key={collection.id} className="min-w-0">
                  <button
                    id={`collection-${collection.id}`}
                    aria-label={`${collection.name} ${collection.resourceCount} ${collection.resourceCount === 1 ? 'recurso disponible' : 'recursos disponibles'}. Actualizada ${exactUpdatedLabel(collection.updatedAt)}`}
                    onClick={() => setSelected(collection)}
                    className="flex h-full min-h-40 w-full touch-manipulation flex-col items-start gap-3 rounded-2xl border-[1.5px] border-foreground bg-card p-4 text-left outline-none hover:bg-background focus-visible:ring-[3px] focus-visible:ring-ring"
                  >
                    <span
                      className={`flex size-11 items-center justify-center rounded-xl border-[1.5px] border-foreground ${['bg-pastel-pink', 'bg-pastel-blue', 'bg-pastel-lime'][index % 3]}`}
                    >
                      <Folder aria-hidden="true" className="size-5" />
                    </span>
                    <span className="max-w-full text-sm leading-snug font-extrabold break-words">
                      {collection.name}
                    </span>
                    <span className="mt-auto max-w-full text-sm leading-snug text-muted-foreground">
                      {collection.resourceCount}{' '}
                      {collection.resourceCount === 1 ? 'recurso' : 'recursos'}
                      <span className="mt-1 block">
                        Actualizada{' '}
                        <time
                          dateTime={collection.updatedAt}
                          title={exactUpdatedLabel(collection.updatedAt)}
                        >
                          {updatedLabel(collection.updatedAt)}
                        </time>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  id="new-collection"
                  className="flex h-full min-h-40 w-full touch-manipulation flex-col items-center justify-center gap-3 rounded-2xl border-[1.5px] border-dashed border-foreground p-4 text-sm font-bold outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring"
                  onClick={() => openNew('new-collection')}
                >
                  <Plus aria-hidden="true" className="size-6" />
                  Nueva colección
                </button>
              </li>
            </ul>
            <Pager
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              onPage={(value) => {
                setPage(value);
                read.retry();
              }}
              label="Páginas de Colecciones"
            />
          </>
        )}
      </ReadState>
      <PrivateStudyDialog
        busy={dialogBusy}
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected && selected !== 'new' ? selected.name : 'Nueva colección'}
        description="Espacio privado. Eliminar una colección no elimina sus materiales ni los quita de Guardados."
        focusTargetId={selected && selected !== 'new' ? `collection-${selected.id}` : newTriggerId}
        fallbackFocusId="collections-title"
      >
        {selected === 'new' ? (
          <CreateCollection
            setDialogBusy={setDialogBusy}
            onCreated={(collection) => {
              setSelected(collection);
              refresh();
            }}
          />
        ) : selected ? (
          <CollectionEditor
            setDialogBusy={setDialogBusy}
            key={selected.id}
            collection={selected}
            onChanged={refresh}
            onRenamed={(name) => setSelected({ ...selected, name })}
            onDeleted={() => {
              pendingFocus.current = true;
              setSelected(null);
            }}
          />
        ) : null}
      </PrivateStudyDialog>
    </section>
  );
}
