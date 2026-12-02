import { Button } from '@/components/ui/shadcn';

export function CatalogFeedback({
  catalog,
  status,
  retry,
}: {
  catalog: 'facultades' | 'materias';
  status: 'loading' | 'failed' | 'ready';
  retry?: () => void;
}) {
  if (status === 'loading') {
    return (
      <p className="py-3 text-sm text-muted-foreground" role="status">
        Cargando {catalog}…
      </p>
    );
  }
  if (status === 'failed') {
    return (
      <div className="grid justify-items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3">
        <p className="text-sm font-bold text-destructive-ink" role="alert">
          No pudimos cargar las {catalog}.
        </p>
        <Button onClick={retry} size="sm" type="button" variant="outline">
          Volver a cargar {catalog}
        </Button>
      </div>
    );
  }
  return null;
}
