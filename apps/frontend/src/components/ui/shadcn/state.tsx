import Link from 'next/link';
import { FileWarning, LoaderCircle, ShieldAlert, WifiOff } from 'lucide-react';

import { Illustration } from '@/components/home/home-ui';
import { Button } from './button';

import { cn } from './utils';

type StatePanelProps = React.ComponentProps<'section'> & {
  action?: React.ReactNode;
  description?: React.ReactNode;
  context?: string;
  heading: React.ReactNode;
  icon: React.ReactNode;
  status: 'empty' | 'error' | 'loading';
};

function StatePanel({
  action,
  className,
  description,
  context,
  heading,
  icon,
  status,
  ...props
}: StatePanelProps) {
  return (
    <section
      data-status={status}
      data-slot="state-panel"
      className={cn(
        'flex min-h-40 flex-col items-center justify-center gap-4 rounded-2xl border-[1.5px] border-border bg-card px-6 py-8 text-center',
        status === 'error' && 'sm:flex-row sm:items-center sm:justify-start sm:gap-6 sm:text-left',
        className,
      )}
      {...props}
    >
      {context && status !== 'error' ? (
        <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
          {context}
        </p>
      ) : null}
      <span aria-hidden="true" data-status-icon className="shrink-0">
        {icon}
      </span>
      <div className="grid min-w-0 gap-2">
        {context && status === 'error' ? (
          <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
            {context}
          </p>
        ) : null}
        <h2 className="text-balance font-sans text-xl font-extrabold tracking-[-0.025em] text-card-foreground">
          {heading}
        </h2>
        {description ? (
          <p className="max-w-lg text-pretty font-sans text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
        {action ? (
          <div
            className={cn(
              'mt-2 flex flex-wrap justify-center gap-3',
              status === 'error' && 'sm:justify-start',
            )}
          >
            {action}
          </div>
        ) : null}
      </div>
    </section>
  );
}

type PublicStateProps = Omit<StatePanelProps, 'children' | 'heading' | 'icon' | 'status'> & {
  heading?: React.ReactNode;
};

export function LoadingState({ className, heading = 'Cargando', ...props }: PublicStateProps) {
  return (
    <StatePanel
      aria-live="polite"
      className={className}
      icon={<LoaderCircle className="size-6 animate-spin text-primary" />}
      role="status"
      status="loading"
      heading={heading}
      {...props}
    />
  );
}

export function EmptyState({
  className,
  heading = 'Todavía no hay resultados',
  description = 'Podés explorar las materias para encontrar más contenido de la comunidad.',
  illustration = 'empty',
  action,
  ...props
}: PublicStateProps & { illustration?: keyof typeof emptyIllustrations }) {
  return (
    <StatePanel
      className={className}
      icon={
        <Illustration
          className="h-32 w-36 object-contain"
          name={emptyIllustrations[illustration]}
          sizes="144px"
        />
      }
      status="empty"
      heading={heading}
      description={description}
      action={
        action ?? (
          <Button asChild>
            <Link href="/universidades">Explorar materias</Link>
          </Button>
        )
      }
      {...props}
    />
  );
}

export function ErrorState({
  className,
  heading = 'No pudimos cargar esto',
  description = 'Revisá tu conexión y probá de nuevo en un rato.',
  action,
  kind = 'server',
  context = kind === 'server'
    ? 'ERROR DEL SERVIDOR'
    : kind === 'permission'
      ? 'SIN PERMISO'
      : 'VISTA PREVIA · NO DISPONIBLE',
  ...props
}: PublicStateProps & { kind?: 'server' | 'permission' | 'preview' }) {
  return (
    <StatePanel
      aria-live="assertive"
      className={className}
      icon={
        kind === 'server' ? (
          <Illustration
            className="h-36 w-36 object-contain sm:h-52 sm:w-52"
            name="gatoDesenchufado"
            sizes="(min-width: 640px) 208px, 144px"
          />
        ) : kind === 'permission' ? (
          <ShieldAlert className="size-12 text-link" />
        ) : (
          <FileWarning className="size-12 text-link" />
        )
      }
      role="alert"
      status="error"
      heading={heading}
      description={description}
      context={context}
      action={
        action ?? (
          <Button asChild variant="outline">
            <Link href="/">Volver al inicio</Link>
          </Button>
        )
      }
      {...props}
    />
  );
}

const emptyIllustrations = {
  empty: 'gatoMochilaVacia',
  search: 'gatoIdea',
  experiences: 'gatoEscribe',
  materials: 'gatoCargando',
  classifieds: 'gatoEtiqueta',
  submissions: 'gatoChecklist',
} as const;

/** In-flow feedback: never obscures a form or makes a promise about unsaved data. */
export function ConnectionNotice({
  children,
  onRetry,
}: {
  children: React.ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-xl bg-foreground px-4 py-3 text-sm leading-relaxed text-card"
    >
      <WifiOff aria-hidden="true" className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-40">{children}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-md px-3 font-bold text-card underline underline-offset-4 hover:bg-card/10 focus-visible:outline-card touch-manipulation"
        >
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
