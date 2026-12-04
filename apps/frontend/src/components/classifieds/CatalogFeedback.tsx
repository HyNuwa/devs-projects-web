import { RetryFeedback } from './RetryFeedback';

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
      <RetryFeedback
        message={`No pudimos cargar las ${catalog}.`}
        label={`Volver a cargar ${catalog}`}
        retry={retry}
      />
    );
  }
  return null;
}
