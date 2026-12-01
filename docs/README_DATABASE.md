# Base de datos

PostgreSQL con Prisma 7. La fuente de verdad es `apps/backend/prisma/schema.prisma`; este documento explica cómo está organizado y qué falta para lo que ya está especificado. Los nombres del dominio siguen [`CONTEXT.md`](../CONTEXT.md).

No hay Redis: sesiones, tokens y contadores viven en Postgres.

## Mapa del modelo

```mermaid
erDiagram
    CAREER ||--o{ STUDY_PLAN : tiene
    STUDY_PLAN ||--o{ STUDY_PLAN_SUBJECT : incluye
    SUBJECT ||--o{ STUDY_PLAN_SUBJECT : "aparece en"
    USER ||--o{ USER_STUDY_PLAN : cursa
    STUDY_PLAN ||--o{ USER_STUDY_PLAN : ""

    SUBJECT ||--o{ MATERIAL : contiene
    USER ||--o{ MATERIAL : sube
    MATERIAL ||--o{ MATERIAL_RATING : ""
    MATERIAL ||--o{ MATERIAL_HELPFULNESS : "me sirvió"
    MATERIAL ||--o{ SAVED_MATERIAL : guardado

    SUBJECT ||--o{ COURSE_REVIEW : ""
    SUBJECT ||--o{ EXAM_EXPERIENCE : ""
    USER ||--o{ COURSE_REVIEW : escribe
    USER ||--o{ EXAM_EXPERIENCE : escribe
    COURSE_REVIEW ||--o{ COMMUNITY_REPORT : ""
    EXAM_EXPERIENCE ||--o{ COMMUNITY_REPORT : ""
    COURSE_REVIEW ||--o{ COMMUNITY_MODERATION_ACTION : ""
    EXAM_EXPERIENCE ||--o{ COMMUNITY_MODERATION_ACTION : ""

    USER ||--o{ POINT_TRANSACTION : gana
    USER ||--o{ USER_BADGE : obtiene
    BADGE ||--o{ USER_BADGE : ""
```

## Modelos por área

| Área | Modelos | Notas |
|---|---|---|
| Cuentas | `User`, `RefreshToken`, `EmailVerification`, `PasswordResetRequest` | Tokens guardados hasheados. `User` ya tiene `isBanned`, `isMuted`, `mutedUntil`, pero no hay lógica que los use. |
| Instituciones y planes | `University`, `Faculty`, `Career`, `StudyPlan`, `StudyPlanSubject`, `Subject`, `UserStudyPlan`, `CatalogSlugAlias` | Universidad → Facultad → Carrera → Plan → Materia ([ADR 0002](adr/0002-jerarquia-universidad-facultad.md)). La materia se vincula al **plan**, no a la carrera, y pertenece a una sola facultad (ver abajo). |
| Recursos | `Material`, `MaterialRating`, `MaterialHelpfulness`, `SavedMaterial` | `Material` guarda el contexto de cursada (`resourceType`, `academicYear`, `professorId`, `shift`), el estado de moderación y los datos del archivo (Drive o staging local). |
| Comunidad | `CourseReview`, `ExamExperience` | Publicación anónima con `isAnonymous`; retiro reversible con `isRemoved`, `removedReason`, `removedAt`, `removedById`. |
| Moderación comunitaria | `CommunityReport`, `CommunityModerationAction` | Un reporte apunta a una reseña **o** a una experiencia. Cada retiro o restauración queda registrado con su motivo. |
| Moderación de materiales | `ModerationLog` (+ enum `ModerationAction`) | Registro de aprobaciones y rechazos. Incluye acciones de ban, mute y guías que nunca se implementaron. |
| Puntos | `PointTransaction`, `User.points`, `User.level`, `User.maxLevel` | Libro de movimientos; `points` es el total acumulado. `maxLevel` es el nivel máximo alcanzado: lo sube el libro y nunca baja (ver abajo). |
| Correcciones | `CorrectionSuggestion` | Una corrección de clasificación sobre un material ajeno: campo, valor actual (para detectar cambios) y propuesto, comentario, estado, quién decidió (autor o moderación) y por qué se cerró. Un índice único parcial permite una sola abierta por material y campo. `Report.priority` marca los reportes prioritarios. |
| Perfil público | `ProfileCustomization` | Una fila por cuenta, creada al guardar por primera vez: avatar, acento, fondo, marco, banner, tema, título, insignias destacadas, aportes fijados (`pinned`, JSON) y «Mostrar mi nivel e insignias». Guarda ids de opciones; lo que deja de valer se ignora al leer. |
| Solicitudes de carrera | `CareerRequest`, `CareerRequestSupporter` | Una solicitud de carrera con su autor, facultad del catálogo o en texto libre (`faculty_text`, `university_text`), link `https` al plan y estado. Quienes tocaron «Yo también» son filas aparte: el autor no es una; la cantidad es 1 + esas filas. |
| Eventos | `Event`, `EventDate`, `EventImage`, `EventInterest`, `EventSave` | Un evento firmado por su autor y de una facultad (`Restrict`), con su estado de publicación y borrado suave (`deleted_at`). Sus fechas, flyers (posición 0 a 2), «Me interesa» y guardados son tablas aparte, en cascada sobre el evento; las dos últimas, una fila por cuenta y evento. `interest_count` es el conteo de `event_interests` (ver abajo). |
| Insignias | `Badge`, `UserBadge` | Tablas creadas, sin datos ni lógica. |
| Heredado | `Professor`, `SubjectProfessor`, `Guide`, `GuideStep` | `Professor` sigue en uso como dato de contexto (quién dictó o tomó). Las guías y las páginas de profesores salieron del producto. |

### Enums relevantes

- `Role`: VISITOR, USER, MODERATOR, ADMIN, SUPERADMIN.
- Contexto de cursada: `Shift`, `CourseCondition`, `CourseAttempt`, `CommunityDifficulty`.
- Finales: `ExamSession`, `ExamFormat`, `ExamOutcome`.
- Recursos: `MaterialResourceType` (PARCIAL, FINAL, APUNTE, RESUMEN, TRABAJO_PRACTICO, GUIA_EJERCICIOS, OTRO) y `MaterialModerationStatus` (PENDING, APPROVED, REJECTED).
- Reportes: `CommunityReportReason` (SPAM_O_REPETIDO, INSULTOS_O_ACOSO, DATOS_PERSONALES, NO_RELACIONADO, POSIBLEMENTE_ENGANOSO, OTRO).
- Eventos: `EventCategory` (COMPETITION, WORKSHOP, TALK, INSTITUTIONAL, STUDENT_CENTER, SPORTS_CULTURE, GROUP_TUTORING), `EventAudience` (FACULTY, UNIVERSITY, OPEN) y `EventModality` (IN_PERSON, VIRTUAL, HYBRID). `ModerationTargetType` suma `EVENT`.

## Preguntas de diseño resueltas

Estas dudas estaban anotadas en el antiguo `README_DATABASE_MODELO.md`.

**¿Por qué la materia se vincula al plan y no a la carrera?** Una misma carrera cambia de plan (Plan 2011, Plan 2023) y la materia puede cambiar de año, de cuatrimestre o desaparecer. `StudyPlanSubject` guarda `year`, `semester` y `credits` para cada plan. Una materia compartida por varias carreras aparece en varios planes sin duplicarse.

**¿Un estudiante puede tener más de una carrera?** Sí. `UserStudyPlan` es la tabla estudiante–plan, con estado ACTIVE, COMPLETED o DROPPED (cursando, terminada, abandonada). Reemplazó al `career_id` único del diseño original. Cada estudiante declara sus carreras en *Mi perfil → Mi carrera* (`GET`/`PUT /users/me/study-plans` con `careerId`; el servidor resuelve el único plan). Guardar conserva las filas que siguen, así que `created_at` dice qué carrera se declaró primero. Son privadas: el perfil público no las muestra.

**¿Cómo se garantiza que una materia pertenezca a una sola facultad?** `Subject.facultyId` es obligatorio y cuatro triggers de la migración `20261011000000_institutions` rechazan con `check_violation` (23514):

- `study_plan_subjects_same_faculty`: vincular un plan con una materia de otra facultad.
- `subjects_faculty_matches_plans`: mover a otra facultad una materia que está en planes.
- `careers_faculty_fixed_with_plans`: mover de facultad una carrera que tiene planes.
- `study_plans_career_same_faculty`: mover un plan con materias a una carrera de otra facultad.

Las relaciones nuevas usan `onDelete: Restrict`: borrar una facultad o universidad con contenido falla. El código de carrera es único por facultad (`@@unique([facultyId, code])`). UNJU y la Facultad de Ingeniería tienen ids fijos (`institutions.constants.ts`) que comparten la migración, el seed y los tests. Desde el cambio `catalogo-editable`, los admins dan de alta y editan el catálogo desde el panel (ver más abajo).

**Rollback:** Prisma no tiene migraciones hacia atrás. `openspec/changes/archive/*-instituciones/rollback.sql` deshace las dos migraciones (`institutions` e `institutions_trigger_locks`) a mano y borra sus filas de `_prisma_migrations`, porque `migrate resolve --rolled-back` solo acepta migraciones fallidas. Aborta si existe una segunda facultad.

**Concurrencia:** el trigger del vínculo plan–materia bloquea con `FOR SHARE` el plan, la carrera y la materia que lee (migración `institutions_trigger_locks`), así que una mudanza simultánea de cualquiera de ellos espera y después se valida.

**¿Por qué se guarda el nivel máximo alcanzado?** Los desbloqueos de personalización no se pierden si bajan los puntos. `users.max_level` (migración `20261012000000_profile_customization`) arrancó igual a `level`. Desde entonces lo escribe `PointLedger` dentro de la transacción que bloquea la cuenta, solo hacia arriba. `rebuild-points` es el único camino que lo baja: lo deja en el nivel reconstruido. El rollback está en `openspec/changes/archive/*-perfil-publico/rollback.sql`.

**¿Por qué los aportes fijados son JSON y no claves foráneas?** Un aporte retirado o borrado tiene que dejar de mostrarse, y volver si se restaura. Con claves foráneas en cascada se perdería esa vuelta. El perfil público filtra los fijados al leer: propios, publicados, no borrados y con nombre.

**¿Por qué la fase de una corrección no se guarda?** Que una sugerencia pase del autor a moderación a los 7 días, o que quede obsoleta porque su campo cambió, se calcula al leer (`created_at` y `current_value` contra el material). No hace falta ninguna tarea programada, y el estado guardado (`CLOSED`) se actualiza cuando alguien la toca o cuando se edita o retira el material. Las migraciones `20261013000000_trust_privileges` y `20261013010000_role_changed_event` agregan la tabla, `reports.priority`, `CORRECTION_ACCEPTED`, la insignia Lupa y la acción `ROLE_CHANGED` del historial. El rollback está en `openspec/changes/archive/*-privilegios-confianza/rollback.sql`. Aborta si ya hay movimientos `CORRECTION_ACCEPTED` o eventos `ROLE_CHANGED`, porque el historial es append-only.

**¿Cómo se evitan URLs de materia ambiguas?** El código de materia es único en todo el sistema (`subjects_code_key`, migración `20261014000000_moderator_scopes`), así que `/materias/:code` nombra siempre una sola materia. Si una facultad nueva trae un código repetido, se le agrega un prefijo al cargarla.

**¿Por qué una carrera tiene un solo plan?** La interfaz no habla de planes ([ADR 0003](adr/0003-un-plan-por-carrera.md)): un estudiante declara su carrera. La tabla de planes queda como detalle interno con un plan por carrera (`study_plans_career_id_key`), y `careers.plan_url` guarda el link al plan oficial (solo `https`).

**¿Cómo se resuelven las URLs del recorrido?** `/universidades/[uni]/[facultad]/[carrera]` usan el nombre corto en minúsculas de la universidad y la facultad, y el código de la carrera. Índices únicos sobre `lower(...)` garantizan que cada slug apunte a una sola fila.

**¿Qué facultades cubre un moderador?** `moderator_scopes (user_id, faculty_id)`, con cascada al borrar la cuenta y `Restrict` sobre la facultad. ADMIN y SUPERADMIN cubren todas sin filas. Ver `README_MODERACION.md` §8.1.

**Universidades precargadas:** la migración de datos `20261014010000_catalog_preload` carga las universidades principales del país con sus facultades, sin carreras, con las fuentes en `docs/catalogo/FUENTES_PRECARGA.md`. El rollback de ambas migraciones está en `openspec/changes/archive/*-alcance-por-facultad/rollback.sql`.

**¿Cómo se edita el catálogo?** Desde el cambio `catalogo-editable` (migración `20261015000000_catalog_editing`), un único `CatalogService` hace todas las escrituras y registra cada una en `moderation_events` (acciones `CATALOG_*`, `CAREER_PUBLISHED`, `CAREER_UNPUBLISHED`, `CAREER_REQUEST_RESOLVED`, con `metadata.before` y `metadata.after`), que solo ven los admins.

- `careers.status` (`DRAFT` o `PUBLISHED`, por defecto `DRAFT`; las carreras que ya existían quedaron publicadas). Las lecturas públicas y las declaraciones filtran `PUBLISHED`; despublicar bloquea la fila de la carrera y falla si alguien la declaró.
- `study_plan_subjects.semester` vale `0` (anual), `1` o `2`, con un CHECK.
- `subjects.code` pasó a `VarChar(60)` para los códigos generados (`unsa-fce-algebra-lineal`). Nombres cortos y códigos nuevos tienen que ser letras ASCII, dígitos y guiones (CHECK `NOT VALID`: las filas viejas no se revisan).
- `catalog_slug_aliases` guarda el slug anterior de una universidad, facultad, carrera o materia renombrada, único por `(kind, coalesce(parent_id, nil), slug)` con un índice de expresión. `target_id` no tiene FK porque apunta a cuatro tablas; el servicio borra los alias junto con su entidad. Los endpoints de recorrido y `GET /subjects/:code` responden `{ redirect }` para un slug viejo, y la página redirige con 308.

El rollback está en `openspec/changes/archive/*-catalogo-editable/rollback.sql`. Aborta si hay códigos de más de 20 caracteres, materias anuales o eventos del catálogo.

**¿Cómo se guarda una optativa?** Desde el cambio `borrador-por-bot` (migración `20261020000000_optativas_and_plan_reading`), `study_plan_subjects.year` y `semester` admiten `NULL`, y un CHECK exige que sean nulos los dos o ninguno. Una fila con ambos nulos es una optativa: la carrera la lista aparte, no suma a los años (`study_plans.duration` sale de `max(year)`) ni a los créditos de la tarjeta. La misma migración agrega `CATALOG_PLAN_READ`, el evento de cada lectura del plan con IA (`metadata.after`: link, enlace seguido (`linked`), modelo, cantidad de líneas y avisos o el código de error, duración). Ese evento también sirve para contar el tope diario de lecturas. El rollback (`openspec/changes/archive/*-borrador-por-bot/rollback.sql`) aborta si hay optativas; el valor del enum queda.

**¿Por qué un evento con varias fechas es una sola fila?** Desde el cambio `eventos-nucleo` (migración `20261120000000_eventos_nucleo`), un ciclo de talleres tiene una ficha, un juego de flyers y un solo conteo de «Me interesa». El listado y el calendario recorren `event_dates` (`starts_at` y `ends_at` opcional, en UTC, con un CHECK de fin posterior al inicio e índice por `starts_at`). Las demás tablas nuevas son `events`, `event_images` (única por `(event_id, position)`), `event_interests` y `event_saves` (clave `(event_id, user_id)`).

- `events.normalized_title` guarda el título en minúsculas, sin tildes y con los espacios colapsados, para el control de duplicados.
- `events.interest_count` se actualiza en la misma transacción que marca o desmarca, con un CHECK que lo mantiene en 0 o más.
- Moderación: `moderation_cases.event_id` y `reports.event_id` tienen FK en cascada y entran en sus CHECK `*_exactly_one_target_check`. `moderation_events.event_id` no tiene FK, como los otros ids del historial, y un CHECK lo exige justo cuando `target_type = 'EVENT'`, con los otros ids nulos. Un índice único parcial permite un solo caso abierto por evento y `kind`. Las apelaciones llegan al evento por su caso.

El rollback está en `openspec/changes/archive/2026-11-30-eventos-nucleo/rollback.sql`. Aborta si existe algún evento, aunque esté borrado, o si el historial ya nombra uno. Como Postgres no borra un valor de enum, recrea `ModerationTargetType` sin `EVENT` y restaura los CHECK de casos y reportes.

**Organizadores (6b).** `Organization` guarda la agrupación, su facultad, cuenta responsable, contacto oficial y estado de verificación. `OrganizationMember` y `OrganizationFollow` usan claves únicas por agrupación y cuenta. `events.organization_id` es opcional: todos los eventos existentes conservan el autor y empiezan sin respaldo de una agrupación. Las decisiones de moderación llevan `organization_id` en el historial inmutable, sin clave foránea, y la migración registra los nuevos motivos de puntos y la insignia Anfitrión. Para un rollback de aplicación se conserva esta migración aditiva; no se borran agrupaciones ni movimientos del historial.

**¿Hace falta una tabla para valorar materiales?** Sí, y existe: `MaterialRating` guarda una valoración de 1 a 5 por usuario y material (único por par), con comentario opcional. `Material.avgRating` y `ratingCount` son un caché de esa tabla. El «Me sirvió» es aparte (`MaterialHelpfulness`) y es la señal principal que se muestra.

## Lo que falta para las especificaciones

| Especificación | Cambios en el esquema |
|---|---|
| [Moderación](README_MODERACION.md) y [ADR 0001](adr/0001-publicacion-inmediata-con-moderacion-posterior.md) | Caso de moderación que agrupe reportes de cualquier contenido (materiales, reseñas, experiencias, eventos, avisos); ocultamiento preventivo; sanciones con vencimiento; apelaciones; registro de «Ver autor» con motivo; `Material` publicado por defecto. |
| [Puntos e insignias](README_PUNTOS_E_INSIGNIAS.md) | Códigos de motivo nuevos (`MATERIAL_PUBLISHED`, `EVENT_PUBLISHED`, reversiones); catálogo de insignias con clave estable; privilegios por nivel. |
| Formularios de experiencias | Nota de promoción, temas y preparación del final, datos de la mesa; `academicYear`, `attempt` y `outcome` pasan a ser obligatorios según el formulario. |
| Organizadores de eventos (cambio 6b) | Organizador verificado. El evento, «Me interesa» y los guardados ya existen (ver arriba). |
| Clasificados | `classified_notices`, `classified_subjects`, `classified_photos` y `classified_saves`. Las fotos WebP se guardan fuera del directorio público; configurar `CLASSIFIEDS_PHOTO_ROOT` en almacenamiento privado persistente. |

## Migraciones

```
20260718225826_add_auth_fields
20260726022757_remove_forum_setup_app            quita el foro
20260807003124_add_point_transactions
20260812000000_add_reviews_and_moderation
20260828090000_add_material_context_and_interactions
20260828100000_expand_community_evidence
20260828110000_add_community_reporting_and_moderation
```

Flujo de trabajo:

```bash
pnpm --filter backend exec prisma migrate dev --name <cambio>   # crea y aplica
pnpm --filter backend exec prisma generate                      # cliente en src/generated/prisma
pnpm --filter backend exec prisma db seed                       # datos de ejemplo (prisma/seed.ts)
```

- Las migraciones que transforman datos llevan una prueba en `prisma/migration-tests/` (se corren con `pnpm --filter backend test:migration:<nombre>`).
- Los rellenos de datos van en `prisma/backfills/`.
- Nunca editar una migración ya aplicada en otra máquina: crear una nueva.
