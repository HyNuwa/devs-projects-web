# CI en GitHub Actions

`CI` ejecuta seis jobs en paralelo en cada PR a `main`, cada push a `main` y por ejecución manual. Usa Node 24, pnpm 10.32.1, PostgreSQL 18.1 para los jobs con base de datos y ningún secreto del repositorio. No hay excepciones ni reintentos de tests en CI.

## Reproducir los jobs

Desde la raíz, con Node 24 y el pnpm fijado en `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm --filter backend exec prisma generate
```

Para las suites con base de datos, usá un PostgreSQL 18 descartable en `127.0.0.1`, en un puerto libre que no sea 5432 ni 5433, con `C.UTF-8` y UTC. Antes de cada comando que accede a la base, comprobá que sus URLs apuntan a esa instancia y a la base indicada; no uses credenciales ni bases de desarrollo o producción. El job `migrations` necesita una base vacía (`devs_project` en CI). Para `backend-e2e`, Vitest crea y migra la base `devs_project_e2e`; Jest usa esa misma base. Para `ui-e2e`, creá una base terminada en `_e2e` y ejecutá sus comandos con `DATABASE_URL` apuntando a ella y `E2E_DATABASE_URL` apuntando a ella o sin definir. No compartas la base de UI con una suite de backend que esté corriendo.

Exportá la `DATABASE_URL` descartable, `TZ=UTC` y, para backend e2e, también `E2E_DATABASE_URL`, `NODE_ENV=test`, `E2E_LOOPBACK_ONLY=1` y una `JWT_SECRET` sintética, por ejemplo `ci-only-jwt-not-for-production`. UI e2e también necesita esa `JWT_SECRET`, pero inicia la API con sus propias variables de test. Redis no hace falta porque los límites en test se guardan en memoria.

Los tiempos locales de referencia excluyen el setup común y no predicen la duración en GitHub Actions.

| Job | Comandos locales (en orden) | Tiempo local |
|---|---|---|
| `lint-typecheck` | `pnpm --filter backend exec eslint '{src,apps,libs,test}/**/*.ts' --max-warnings 0`; `pnpm --filter backend exec tsc --noEmit -p tsconfig.json`; `pnpm --filter frontend exec eslint --max-warnings 0`; `pnpm --filter frontend exec tsc --noEmit` | 1 min 46 s |
| `unit` | `pnpm --filter backend test`; `pnpm --filter backend test:vitest`; `pnpm --filter frontend test`; `node --test tests/support/e2e-env.test.ts` | 2 min 24 s |
| `backend-e2e` | `pnpm --filter backend test:vitest:e2e`; `DATABASE_URL="$E2E_DATABASE_URL" pnpm --filter backend test:e2e` | 3 min 15 s; medir también en Actions antes de dividir |
| `migrations` | `pnpm --filter backend test:vitest:migration` | 5 s; **66/66** con PostgreSQL **18.1** |
| `build` | `pnpm build:backend`; `NEXT_TELEMETRY_DISABLED=1 pnpm build:frontend` | 1 min 16 s |
| `ui-e2e` | `pnpm exec e2e-web install chromium --with-deps` (en Linux); `pnpm --filter backend exec prisma migrate deploy`; `node --test tests/support/seed-e2e.test.ts`; `CI=1 pnpm exec e2e run --retries 0` | 54 s, con Chromium ya instalado |

En la [primera corrida verde en Actions](https://github.com/HyNuwa/devs-projects-web/actions/runs/46659619100), los seis jobs demoraron 3 min 28 s en total. `backend-e2e` demoró 3 min 20 s, incluido el setup; queda sin dividir porque está por debajo de 15 min.

Los siguientes scripts `tsx` de `apps/backend/package.json` se verificaron en PostgreSQL 18.1 y quedan **manuales**, no forman parte del job `migrations`. Para correrlos, usá `pnpm --filter backend run <script>` con `MIGRATION_TEST_DATABASE_URL` o `DATABASE_URL` apuntando a una base descartable y vacía:

- `test:migration:material-context`
- `test:migration:community-evidence`
- `test:migration:community-moderation`
- `test:migration:publication-status`
- `test:migration:moderation-cases`
- `test:integration:material-ranking`

## Diagnosticar fallos

En la pestaña Checks del PR o en Actions, abrí el job rojo y el primer paso que falló. ESLint y TypeScript indican el archivo y la línea; Jest y Vitest indican la prueba y la aserción. `migrations` imprime la versión del servidor antes de correr los tests. En `ui-e2e`, descargá el artefacto `ui-e2e-results` y revisá `logs/apps.log` para errores de arranque y el reporte de `e2e` para fallos de navegador.

## Ejecución sin acceso de red

Estas alternativas son solo para corridas locales aisladas. Si Prisma no puede descargar su motor, proporcioná una copia local del motor de esquema de la versión instalada y de tu plataforma con `PRISMA_SCHEMA_ENGINE_BINARY=/ruta/al/schema-engine`. Si Next no llega a Google Fonts, apuntá `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` a un archivo CommonJS local con un mapa de URLs CSS de Figtree y Caveat a respuestas CSS de prueba. La variable también se pasa al servidor Next de UI e2e. No la uses para validar la descarga real de fuentes ni la configures en Actions.

## Protección de `main`

Después de que los jobs aparezcan en GitHub, el dueño configura [la protección de ramas](https://github.com/HyNuwa/devs-projects-web/settings/branches): exigir PR y los seis checks de la tabla antes de hacer merge. La workflow no cambia permisos ni reglas del repositorio; la rama base es `main`.
