# Moderación

> **Estado:** propuesta acordada (septiembre 2026). Casi nada de esto está implementado; lo que ya existe se marca en §2.
> **Decisión de fondo:** `docs/adr/0001-publicacion-inmediata-con-moderacion-posterior.md`.
> **Relacionado:** `CONTEXT.md` (glosario), `docs/README_PUNTOS_E_INSIGNIAS.md` (puntos, privilegios y sanciones).

## 1. Objetivo y principios

La moderación cuida que DevsProject sea útil y seguro sin volverse un cuello de botella. Un equipo chico no puede revisar cada cosa que se publica, así que el trabajo de moderación se concentra en lo que el sistema o la comunidad marcan como sospechoso.

1. **Se publica al instante.** Materiales, reseñas, experiencias, eventos y avisos de Clasificados se ven apenas se publican. La revisión previa es la excepción (§3.3).
2. **Reportar no es borrar.** Un reporte abre o suma a un caso. Solo varias señales independientes ocultan algo antes de que moderación decida (§4.4).
3. **Toda decisión tiene una razón escrita** y queda registrada con quién, cuándo y por qué. El autor ve la razón; nunca ve quién decidió ni quién reportó.
4. **Retirar es reversible.** Nada se borra de forma permanente por moderación: se retira y se puede restaurar.
5. **Las personas deciden; el sistema sugiere.** Las sanciones las aplica moderación. El sistema solo oculta de forma preventiva y sugiere el siguiente paso.

## 2. Qué ya existe

| Pieza | Estado actual |
|---|---|
| Roles | `VISITOR`, `USER`, `MODERATOR`, `ADMIN`, `SUPERADMIN`. |
| Materiales | Empiezan en `PENDING` y se publican al aprobarse (`APPROVE_MATERIAL`, `REJECT_MATERIAL` con motivo). **Cambia** (§3). |
| `ModerationLog` | Registra acciones sobre usuarios y materiales (`BAN_USER`, `MUTE_USER`, `REMOVE_MATERIAL`, `PROMOTE_MODERATOR`, etc.) con motivo y vencimiento. |
| `CommunityReport` | Reportes de reseñas y experiencias con 6 motivos. **No tiene estado** y no existe para materiales, eventos ni Clasificados. |
| `CommunityModerationAction` | Retirar y restaurar reseñas y experiencias, con razón obligatoria. |
| Usuario | `isBanned`, `isMuted`, `mutedUntil`. |
| Panel actual | Cola de materiales pendientes y reportes de la comunidad, con el «autor interno» visible siempre. |
| Clasificados | Los avisos usan el sistema común de revisión previa, reportes, casos y apelaciones. Los moderadores ven casos de sus facultades; la ficha del caso no incluye el contacto. |

## 3. Cómo se publica cada contenido

### 3.1 Resumen

| Contenido | Al publicar | Después |
|---|---|---|
| Material | Controles automáticos (§3.2) y se publica | Reportes |
| Reseña de cursada y experiencia de final | Se publica | Reportes |
| Evento | Controles automáticos (§3.2) y se publica, siempre firmado por la cuenta que lo publica | Reportes |
| Aviso de Clasificados | Controles automáticos más estrictos contra spam y estafas (§3.2) y se publica | Reportes |

### 3.2 Controles automáticos antes de publicar

**Materiales:**
- Formato admitido y hasta 25 MB por archivo (ya existe).
- Archivo no vacío y que se pueda abrir.
- Materia y tipo de recurso obligatorios.
- **Duplicado exacto:** si el mismo archivo (mismo hash) ya está publicado en esa materia, se bloquea la subida y se muestra el existente.
- **Ritmo:** hasta 10 subidas por día por cuenta.

**Eventos** (cambio `eventos-nucleo`, spec `events/publishing`):
- **Ritmo:** hasta 5 eventos nuevos por cuenta en 24 horas; el mensaje dice cuándo puede volver a publicar. Las ediciones no cuentan.
- **Duplicado:** se bloquea un evento con el mismo título (sin distinguir mayúsculas, tildes ni espacios de más) y la misma primera fecha que otro de la misma cuenta publicado, en revisión previa u oculto mientras se revisa, y se muestra el existente.
- **Flyers:** hasta 3 imágenes JPG, PNG o WebP de hasta 5 MB. Si un archivo no se puede abrir como imagen, se rechaza el evento entero y no se guarda nada.
- **Enlaces:** solo `https`. Un enlace por un acortador conocido (bit.ly, tinyurl.com, cutt.ly, goo.gl, entre otros) manda el evento a revisión previa (§3.3).

**Avisos de Clasificados:** además de los campos obligatorios, se bloquean los avisos repetidos de la misma cuenta y se marcan para revisión previa los que tienen enlaces externos sospechosos.

**Para más adelante:** detección automática de datos personales (nombres, DNI, legajos) en los archivos y escaneo de virus.

### 3.3 Revisión previa (la excepción)

Una publicación espera aprobación antes de verse solo si se cumple alguna de estas condiciones:

- La cuenta tiene **menos de 7 días** o **no verificó su email**.
- La cuenta tuvo **un retiro por normas en los últimos 90 días**.
- Los controles automáticos la marcaron como **spam o duplicado casi exacto**.
- Es un evento cuyo autor tiene **2 o más eventos retirados**, o con un enlace por un acortador conocido (§3.2).

Mientras espera, el autor la ve en *Mis aportes* como «En revisión previa», con la razón («tu cuenta es nueva»). Si se rechaza, recibe el motivo y puede corregir y reenviar.

## 4. Reportes y casos

### 4.1 Qué se puede reportar

Todo lo publicado: materiales, reseñas, experiencias, eventos y avisos de Clasificados. Solo pueden reportar cuentas con sesión iniciada. Una misma cuenta reporta un contenido una sola vez.

### 4.2 Motivos

Los seis que ya existen, para todos los tipos: spam o contenido repetido, insultos o acoso, expone datos personales, no relacionado con la materia, información posiblemente engañosa, y otro motivo (con explicación obligatoria).

### 4.3 Casos

Todos los reportes sobre un mismo contenido se agrupan en **un caso**. Moderación resuelve casos, no reportes sueltos.

Estados del contenido y del caso:

```
Publicado → Reportado → Oculto (en revisión) → Restaurado
                     ↘                       ↘ Retirado
                       Mantenido visible
```

- **Reportado:** hay un caso abierto; el contenido sigue visible.
- **Oculto (en revisión):** se ocultó de forma preventiva (§4.4) hasta que moderación decida.
- **Mantenido visible:** moderación desestimó los reportes.
- **Retirado:** moderación lo sacó de la vista pública. Es reversible.
- **Restaurado:** vuelve a verse, sin perder su historial.

Cada reporte queda como **confirmado** (el contenido se retiró) o **desestimado** (se mantuvo visible). Esto alimenta la precisión de quien reporta, que usa el privilegio *Reportes prioritarios*.

### 4.4 Ocultamiento preventivo

El sistema oculta un contenido hasta que moderación lo revise cuando:

- recibe **3 reportes de cuentas distintas en 48 horas**, contando solo cuentas con email verificado y más de 7 días de antigüedad; o
- recibe **1 reporte por datos personales** de una cuenta con email verificado y más de 7 días de antigüedad, porque el daño es inmediato. Si lo hace una cuenta que no cumple esas condiciones, el reporte se suma al caso con prioridad alta pero no oculta el contenido.

Los reportes de cuentas con *Reportes prioritarios* valen doble para este cálculo. El autor ve su contenido como «Oculto mientras se revisa» y no se le descuentan puntos hasta que haya una decisión.

### 4.5 Cola de moderación

Fuera de «Vencidos», cada grupo de la cola ordena así: primero los ocultos, luego los de alta prioridad (datos personales), luego los que tienen un **reporte prioritario** (de alguien con al menos 5 reportes confirmados, un 70 % de acierto en 90 días y buena posición; `README_PUNTOS_E_INSIGNIAS.md` §5), luego por cantidad de reportes y por último los más viejos. La prioridad solo ordena: moderación no ve qué reporte la tiene ni quién reportó. Cada moderador ve solo los casos de su facultad (§8).

**Pestaña Correcciones:** lista las sugerencias de corrección que su autor no decidió en 7 días, las más viejas primero, con quién las sugirió. Aceptar cambia el material como si lo editara su autor. Nadie decide sobre su propia sugerencia ni sobre su propio material.

## 5. Decisiones sobre un caso

| Decisión | Efecto | Razón |
|---|---|---|
| Mantener visible | Desestima los reportes y cierra el caso | Opcional, interna |
| Retirar | Saca el contenido de la vista pública y de los resúmenes; revierte sus puntos (ver `README_PUNTOS_E_INSIGNIAS.md` §3.3) | **Obligatoria**, la ve el autor |
| Restaurar | Vuelve a publicar un contenido retirado y reotorga sus puntos | **Obligatoria**, interna |

**Qué ve el autor:** qué se decidió, la razón escrita, la fecha y qué puede hacer (corregir y reenviar, o apelar). **Nunca** ve el nombre del moderador ni quién reportó.

**Qué ve quien reportó:** que su reporte fue revisado. No ve la razón ni datos del autor.

**Conflicto de interés:** un moderador no puede resolver casos sobre su propio contenido.

## 6. Sanciones

### 6.1 Escalera

| Paso | Cuándo | Quién la aplica | Efecto |
|---|---|---|---|
| Advertencia | Primer retiro por normas en 90 días | `MODERATOR`: al retirar, la pantalla ofrece «Advertir también» (marcado cuando es el paso sugerido, nunca en publicaciones anónimas) | Solo aviso; queda en el historial |
| Silenciamiento | Segundo retiro por normas en 90 días (el panel lo **sugiere**) | `MODERATOR` | 7 días fijos (§6.3) (`isMuted`, `mutedUntil`) |
| Suspensión | Tercer retiro por normas en 90 días, o un retiro nuevo con un silenciamiento en los últimos 90 días | `MODERATOR` la **propone**; la confirma un `ADMIN` | No puede iniciar sesión (§6.4); 7 días, 30 días o permanente (`isBanned`, `bannedUntil`) |

**Excepción:** spam y cuentas falsas pueden suspenderse de entrada, sin pasar por los pasos anteriores.

El sistema **nunca** aplica una sanción solo: calcula el paso sugerido y moderación decide.

**Qué cuenta como retiro por normas:** la decisión «Retirar» sobre un caso. No cuentan el borrado que hace el propio autor, el rechazo en revisión previa, ni un retiro que después se restauró o se revirtió por apelación.

**Sanciones sin caso:** desde *Usuarios* se puede advertir o silenciar cualquier cuenta con una razón obligatoria. El paso sugerido es solo una ayuda. Esas acciones **no nombran un caso**: un pedido que nombra uno se rechaza como inválido, igual para cualquier cuenta, así que su resultado nunca depende de quién escribió el contenido de un caso. La única sanción ligada a un caso es la advertencia que se da al decidirlo («Advertir también»).

**Fin de una sanción:** no hace falta ningún proceso periódico. Una cuenta está silenciada mientras `mutedUntil` sea posterior a ahora, y una suspensión temporal dura mientras `bannedUntil` lo sea. Al pasar la fecha, deja de aplicarse sola.

**Publicaciones anónimas:** desde un caso se puede advertir al autor sin verlo («Advertir también»), y el caso sigue mostrando «Autor oculto». El servidor resuelve la cuenta desde el caso; quien modera no la elige ni la ve, y la respuesta de la decisión es la misma se haya registrado o no la advertencia. En un caso anónimo la opción **nunca viene marcada**: marcarla según el historial del autor diría algo sobre él. Un `ADMIN` ve la sanción en la ficha del usuario como «por un caso sobre una publicación anónima», con la razón y la fecha pero **sin enlace** al caso; un `MODERATOR` no la ve (§13.1). Relacionar la cuenta con la publicación sigue exigiendo **Ver autor** (§9).

### 6.2 Efectos sobre puntos y privilegios

Mientras dura una sanción, la cuenta no gana puntos, sus «Me sirvió» no cuentan, se ocultan sus personalizaciones y pierde los privilegios de confianza (detalle en `README_PUNTOS_E_INSIGNIAS.md` §5.2).

Por ahora solo se aplica lo que la sanción bloquea directamente (publicar y «Me sirvió», §6.3). Congelar puntos, ocultar personalizaciones y quitar privilegios llega con el cambio de puntos e insignias. Los puntos que se reotorgan por una apelación aceptada se otorgan igual, porque el retiro fue un error.

### 6.3 Silenciamiento

Dura **7 días fijos**. Mientras dura, la cuenta no puede publicar, editar ni reenviar sus aportes, reportar ni marcar «Me sirvió». Puede leer, buscar, descargar y guardar. Cualquier `MODERATOR` puede **quitar el silencio** antes de tiempo.

Las acciones bloqueadas se muestran deshabilitadas con la explicación («Estás silenciado hasta el 6 oct: no podés publicar, reportar ni marcar Me sirvió»), para que nadie complete un formulario que no va a poder enviar. El servidor las rechaza igual.

### 6.4 Suspensión

- La propone un `MODERATOR` con una razón. No afecta a la cuenta hasta que un `ADMIN` la confirma o la rechaza, también con una razón.
- Duración: 7 días, 30 días o permanente.
- Al confirmarla se cierran todas las sesiones de la cuenta. El ingreso y la renovación de sesión se rechazan mostrando la razón y hasta cuándo. Mientras vence el acceso ya emitido (hasta 15 minutos), las acciones que escriben (publicar, reportar, «Me sirvió») igual verifican el estado de la cuenta.
- Sus aportes publicados **siguen visibles**. Al confirmar, el `ADMIN` puede marcar «Retirar también sus aportes publicados» (pensado para spam): se retiran con la misma razón y se revierten sus puntos.
- Solo un `ADMIN` puede levantar una suspensión antes de tiempo.

## 7. Apelaciones

- Se pueden apelar los **retiros** y las **sanciones** (advertencia, silenciamiento, suspensión). No se apelan el rechazo en revisión previa (se corrige y se reenvía) ni «Mantener visible» (quien reporta no apela).
- Se puede apelar **una vez por decisión**, dentro de los **14 días**, desde *Mis envíos* o desde el aviso de la sanción.
- Una cuenta suspendida apela desde la pantalla de ingreso: al rechazar el ingreso se muestran la razón, hasta cuándo y el formulario «Apelar esta suspensión», que exige las credenciales correctas y sirve solo para esa suspensión.
- La apelación incluye una explicación de quien apela (obligatoria).
- La revisa **otro** moderador, nunca quien tomó la decisión. Una apelación sobre una suspensión la revisa un `ADMIN`. Las apelaciones **sobre contenido anónimo** las resuelve siempre un `ADMIN`, sea quien sea quien apela: las de retiros de publicaciones anónimas y las de sanciones que vienen de un caso sobre una publicación anónima. Si un moderador pudiera responder las de estudiantes y no las de otros moderadores, esa diferencia revelaría que el autor anónimo es del equipo; y ver quién apela una advertencia junto a la razón y la fecha del retiro revelaría quién lo escribió. Un `MODERATOR` las ve en solo lectura con «La resuelve un admin» y quien apela como «Autor oculto» (por ejemplo, «Advertencia · Autor oculto»), todas iguales, junto con las que no puede resolver solo por su rol (por ejemplo, de otro moderador), para que su ausencia no revele quién apeló. Si no hay nadie habilitado (por ejemplo, un solo moderador), espera a un `ADMIN`.
- La respuesta es **final** y siempre lleva una razón escrita.
- Apelar no revela al autor de una publicación anónima: quien revisa ve «Autor oculto» y, si lo necesita, usa **Ver autor** con un motivo, que queda registrado (§9).
- Si se acepta un **retiro**: el contenido se restaura, los puntos se reotorgan, el retiro deja de contar para la escalera y se anula la advertencia que se haya dado junto con ese retiro.
- Si se acepta una **sanción**: se levanta en el momento y deja de contar.
- Si se rechaza, la decisión se mantiene y no hay otra apelación.

## 8. Roles y alcance

| Rol | Alcance | Puede |
|---|---|---|
| `USER` | — | Publicar, reportar, apelar |
| `MODERATOR` | **Una o más facultades asignadas** | Resolver casos, retirar y restaurar, advertir y silenciar, aprobar o rechazar la revisión previa, resolver apelaciones de otros moderadores |
| `ADMIN` | Todas las facultades | Todo lo anterior, suspender, verificar organizadores, asignar moderadores y su facultad, editar el catálogo y resolver solicitudes de carrera (§8.2) |
| `SUPERADMIN` | Toda la plataforma | Todo lo anterior, gestionar admins y la configuración (umbrales de §4.4, límites de §3.2) |

**Quién sanciona a quién:** nadie se sanciona a sí mismo. Un `MODERATOR` no sanciona a otro `MODERATOR`, `ADMIN` ni `SUPERADMIN`: a un moderador lo sanciona un `ADMIN`, y a un `ADMIN` solo un `SUPERADMIN`. Tampoco se sanciona a una cuenta desde un caso que uno reportó, ni desde *Usuarios* a una cuenta cuyo contenido **no anónimo** uno reportó en los últimos 90 días («Reportaste contenido de esta cuenta: lo resuelve otra persona de moderación»). Solo la advertencia al decidir un caso («Advertir también») queda afuera de esta regla: ahí aplica la del caso, y rechazarla por otro reporte podría revelar quién escribió una publicación anónima. Con contenido anónimo no se bloquea: el bloqueo mismo revelaría la autoría.

Hoy DevsProject solo tiene contenido en la FI UNJu, así que en la práctica todos los moderadores cubren la misma facultad. La asignación por facultad evita rehacer el modelo cuando se sumen otras.

### 8.1 Alcance de moderación

Desde el cambio `alcance-por-facultad` (spec `moderation/scope`):

- **Asignación:** un `ADMIN` elige las facultades al hacer moderadora a una cuenta (al menos una, preseleccionadas con las de sus carreras) y las cambia desde la ficha. Cada cambio queda en el historial (`MODERATOR_SCOPE_CHANGED`, con las facultades de antes y de después), visible solo para `ADMIN`. Quitar el rol borra sus facultades. Los moderadores que ya existían cubren la FI UNJu.
- **Facultad de un caso:** la de la materia del contenido, calculada al leer, nunca guardada. Un evento no tiene materia: su caso es de la facultad del propio evento. Un caso sin materia ni facultad (avisos, cuando lleguen) lo ven solo los `ADMIN`.
- **Qué ve un moderador:** casos, revisiones previas, correcciones, apelaciones, historial y contadores de sus facultades. Sin facultades no ve ningún caso y el panel se lo explica. Lo de otra facultad responde igual que algo que no existe.
- **Usuarios:** ve y puede sancionar a las cuentas con una carrera declarada en sus facultades o autoras con nombre de un caso en ellas. Un caso anónimo nunca hace visible a su autor. La ficha muestra todo el historial de la cuenta, también de otras facultades, porque la escalera cuenta todo.
- **Apelaciones:** las revisa otro moderador que cubra esa facultad; si no hay otro, esperan a un `ADMIN`.
- **Panel:** «Tu rol: moderación · FI UNJU». Los `ADMIN` filtran Casos, Correcciones, Apelaciones e Historial por facultad (`?facultad=`).

### 8.2 Catálogo y solicitudes de carrera

Desde el cambio `catalogo-editable` (specs `academic-structure/catalog-editing` y `academic-structure/career-requests`), la pestaña **Catálogo** del panel es solo para `ADMIN` y `SUPERADMIN`:

- **Árbol:** universidad → facultad → carrera → materias. Se crean y editan universidades, facultades, carreras y materias; los nombres cortos y códigos viejos quedan como alias que redirigen. Solo se borra lo vacío.
- **Carreras en borrador:** una carrera nueva no aparece en el recorrido ni se puede declarar hasta que un admin la publica. Una publicada vuelve a borrador solo si nadie la declaró.
- **Carga masiva:** `año;cuatrimestre;nombre[;créditos]` por línea (cuatrimestre `1`, `2` o `A` para anual), u `O;;nombre[;créditos]` para una optativa, con vista previa; solo agrega o actualiza.
- **Lectura del plan** (cambio `borrador-por-bot`, spec `academic-structure/plan-reading`): en una carrera en borrador con link al plan, «Leer plan con IA» llena el cuadro de la carga masiva con las materias que Gemini lee del plan, y muestra avisos (qué versión usó, qué enlace siguió, qué quedó dudoso). No cambia el catálogo: el admin revisa en la vista previa y confirma. Cada lectura, exitosa o no, queda en el historial como «Lectura del plan». Límites: 20 por hora por admin y un tope diario para todos (`PLAN_READING_DAILY_LIMIT`, 100 por defecto).
- **Solicitudes:** los estudiantes piden su carrera con el link al plan oficial y se suman con «Yo también». Un admin la acepta (crea la carrera en borrador), la rechaza con motivo o la marca como ya cargada. Quienes la pidieron reciben un email al rechazarla o al publicarse la carrera.

Los `MODERATOR` no editan el catálogo.

**Cómo se llega a moderar:** por invitación de un `ADMIN`. Cumplir los requisitos de *Invitación a moderar* (`README_PUNTOS_E_INSIGNIAS.md` §5) solo hace elegible. Solo ADMIN y SUPERADMIN ven la marca «Elegible» y su filtro en *Usuarios*, porque los requisitos cuentan retiros de contenido anónimo. Desde la ficha, «Hacer moderador» pasa la cuenta de USER a MODERATOR.

**Cambios de rol:** el endpoint admite solo roles válidos; otorgar o quitar ADMIN o SUPERADMIN requiere ser SUPERADMIN, y nadie cambia su propio rol. Cada cambio real queda en el historial (`ROLE_CHANGED`, con el rol anterior y el nuevo), que en la pestaña Historial ven solo ADMIN y SUPERADMIN; un pedido que no cambia el rol no registra nada.

## 9. Publicaciones anónimas en moderación

Moderación puede saber quién escribió una publicación anónima, pero **no lo ve por defecto**. En el caso aparece «Autor oculto» y un botón **Ver autor**, que pide un motivo (por ejemplo, «evaluar reincidencia para una sanción») y **queda registrado** en el historial. Así el anonimato también se protege frente a moderadores que son compañeros de cursada.

Las sanciones sobre una publicación anónima se aplican a la cuenta del autor sin revelar públicamente quién es.

**Reglas para no reabrir canales** (cambios `moderacion-ajustes` y `endurecer-auth-anonimato`):

- Las decisiones sobre una publicación anónima (retiro, restauración, aprobación de la revisión previa, apelación aceptada) **no mueven puntos**: los puntos y el nivel son públicos, y verlos cambiar con la decisión nombraría al autor. Una anónima retirada conserva sus puntos hasta que el cambio de puntos quite los de todas las anónimas a la vez (`README_PUNTOS_E_INSIGNIAS.md` §3.4).
- Para un `MODERATOR`, *Usuarios* **ignora** los retiros de publicaciones anónimas y las sanciones de casos sobre publicaciones anónimas: la lista, sus filtros, los conteos (aportes publicados y retiros en 90 días), el estado, el paso sugerido y la línea de tiempo. Lo mismo la ficha del autor en un caso firmado (retiros en 90 días) y la preselección de «Advertir también». Si no, decidir un caso anónimo y mirar después qué cuenta cambió revelaría quién lo escribió. Un `ADMIN` ve todo. Esto reemplaza el riesgo aceptado de `moderacion-ajustes`: la reincidencia anónima sigue contando en la escalera de las decisiones, y un `MODERATOR` que la necesite usa **Ver autor**, que queda registrado, o la deja a un `ADMIN` (cambio `endurecer-auth-anonimato`).
- En el **historial**, un `MODERATOR` **no ve** los eventos sobre una cuenta que vienen de un caso anónimo, con ningún filtro: sanciones (advertencia, silenciamiento, suspensión, levantamiento, propuesta de suspensión y su rechazo) y apelaciones de esas sanciones con su respuesta. Un `ADMIN` ve todo. Así no se puede cruzar el texto o la hora con la cuenta, y tampoco sirve que la fila exista o no: «Advertir también» no advierte en silencio a un autor del equipo, así que una advertencia después de un retiro anónimo diría que el autor no es del equipo. De las apelaciones de retiros anónimos tampoco ve la razón, igual que en la apelación de solo lectura. La razón del retiro sigue visible: la ficha no lista retiros anónimos con los que compararla. Cualquier vista nueva que muestre sanciones o apelaciones debe respetar esta regla.

## 10. Organizadores verificados (Eventos)

- Una **agrupación** (centro de estudiantes, club, cátedra, secretaría) pide la verificación desde un formulario, con un contacto oficial (mail institucional o redes).
- **`ADMIN`** y **`SUPERADMIN`** pueden aprobar, rechazar o retirar la verificación con un motivo. El contacto solo se muestra a la persona responsable y a administración.
- Una agrupación verificada tiene **miembros** que publican en su nombre. La persona responsable los agrega o quita; moderación puede quitarlos dentro de su facultad con un motivo. Las decisiones de verificación y las bajas por moderación quedan en el historial.
- Los eventos muestran quién los respalda: «Publicado por la comunidad» o «✓ Centro de Estudiantes FI · verificado».
- El evento sigue firmado y sujeto a revisión previa. Si se retira la verificación, deja de mostrar el respaldo y de aparecer en el filtro de organizadores seguidos, sin retirar el evento por ese solo motivo.

## 11. Historial y auditoría

Todo queda registrado, sin excepción: decisiones sobre casos, revisiones previas, sanciones, apelaciones, cambios de rol, verificaciones de organizadores, cada uso de **Ver autor** y cada cambio del catálogo (altas, ediciones, bajas, publicaciones, materias de una carrera, cargas masivas y solicitudes resueltas, con el antes y el después). Cada registro guarda quién, qué, sobre qué, cuándo y la razón.

El historial es de solo lectura: nadie puede editar ni borrar un registro.

## 12. Cambios necesarios

### 12.1 Esquema (Prisma)

- **Material:** el estado de publicación pasa a `PUBLISHED` por defecto; `PENDING` queda solo para la revisión previa (§3.3). Se agregan `HIDDEN` (ocultamiento preventivo) y `REMOVED` (retirado). Hash del archivo para detectar duplicados.
- **Reportes:** generalizar `CommunityReport` para cualquier contenido (materiales, reseñas, experiencias, eventos, avisos) y agregar estado del reporte (`OPEN`, `CONFIRMED`, `DISMISSED`).
- **Nuevo `ModerationCase`:** agrupa los reportes de un contenido, con estado, facultad y quién lo resolvió.
- **Nuevo `Appeal`:** decisión apelada, explicación, estado, quién la revisó y razón.
- **`ModeratorScope` (cambio `alcance-por-facultad`):** qué facultades cubre cada moderador. Ver §8.1.
- **Revelación de autor:** cada uso de «Ver autor» (moderador, publicación, motivo, fecha) se guarda como un evento `AUTHOR_REVEALED` del historial único, visible solo para `ADMIN`.
- **Advertencias:** agregar `WARN_USER` a `ModerationAction`.
- **Organizadores:** nuevos `Organization` (verificada o no) y `OrganizationMember`.

### 12.2 Pantallas afectadas

- **Subir material:** ya no dice «pasa por revisión»; dice que se publica al instante (o por qué queda en revisión previa).
- **Mis aportes:** estados nuevos (Publicado, En revisión previa, Oculto mientras se revisa, Retirado) y el botón para apelar.
- **Panel de moderación:** la pestaña *Materiales* pasa a ser una cola de **casos** (reportes y revisiones previas); se suman *Usuarios*, *Apelaciones* e *Historial* (§13).
- **Eventos:** etiqueta de respaldo en tarjetas y fichas; formulario para verificar una agrupación.
- **Normas de la comunidad:** reflejar la publicación inmediata, el ocultamiento preventivo y las apelaciones.

## 13. Panel de moderación: Usuarios e Historial

### 13.1 Ficha de un usuario

Un moderador ve:

- **Datos básicos:** usuario, carrera, antigüedad de la cuenta y si verificó el email.
- **Estado:** activo, advertido, silenciado hasta una fecha o suspendido.
- **Números:** aportes publicados, retiros por normas en los últimos 90 días y precisión de sus reportes (confirmados sobre confirmados más desestimados; se muestra solo con al menos 5 reportes resueltos, para no etiquetar a nadie por uno o dos).
- **Línea de tiempo** de decisiones sobre esa cuenta y el **paso sugerido** de la escalera (§6.1).

La lista se filtra por «Con sugerencias», «Sancionados» y «Revisión previa», y se busca por usuario. Los `ADMIN` ven además las suspensiones propuestas.

Acciones: advertir, silenciar o quitar el silencio, y **proponer** una suspensión, que confirma un `ADMIN`.

No ve el email completo ni cuáles publicaciones anónimas son de esa persona, salvo con **Ver autor** (§9). Para un `MODERATOR`, nada de la ficha ni de la lista depende de contenido anónimo: ni los aportes publicados (cuentan solo los firmados), ni los retiros, ni las sanciones de casos anónimos, ni el estado ni el paso sugerido que salen de ellos (§9). Un `ADMIN` ve todo, y por eso puede ver un paso sugerido distinto para la misma cuenta.

### 13.2 Historial

- Cada `MODERATOR` ve el historial de **sus facultades** (§8.1), con filtros por tipo de acción, moderador, contenido y fecha. No ve los cambios de rol ni de facultades, ni los del catálogo (§8.2).
- `ADMIN` ve el de todas las facultades.
- El registro de usos de **Ver autor** lo ven **solo los `ADMIN`**, para detectar abusos de esa función.

## 14. Plazos y conservación de datos

### 14.1 Vigencia de las sanciones para la escalera

Advertencias y silenciamientos cuentan **90 días** para calcular el paso sugerido. Después quedan en el historial, pero no suben el paso. Una suspensión no vence para la escalera.

### 14.2 Tiempo de respuesta

- **Objetivo:** 48 horas para casos con contenido oculto y 7 días para el resto.
- **Si se pasa el plazo:** el caso pasa al grupo «Vencidos», arriba de todo en la cola (los más atrasados primero) y con la marca «Vencido», y los `ADMIN` ven en el panel un aviso con la cantidad de casos vencidos (sin email por ahora, §15).
- **Contenido oculto sin revisar a los 7 días:** vuelve a verse automáticamente y queda marcado para revisión, para que un grupo no pueda dejar algo oculto indefinidamente con reportes.

### 14.3 Conservación

| Dato | Cuánto se guarda |
|---|---|
| Casos y decisiones | Mientras exista la cuenta del autor (son evidencia) |
| Reportes desestimados | 12 meses; después se borra quién reportó y queda solo el motivo |
| Registros de «Ver autor» | 2 años |

**Pendiente:** estas purgas se implementan en un cambio posterior. El historial empezó en septiembre de 2026, así que nada vence antes de septiembre de 2027. Borrar registros de «Ver autor» va a requerir una excepción controlada al historial de solo lectura.

## 15. Pendiente: notificaciones

Hoy DevsProject no tiene notificaciones. Mientras tanto, moderación avisa **dentro de la app**:

- **Sanciones:** un aviso en la barra superior mientras la sanción está activa (razón, hasta cuándo y «Apelar»), y la sección *Sanciones* en Mis envíos.
- **Retiros, rechazos y respuestas a apelaciones:** el estado y la razón en Mis envíos.
- **Casos vencidos (§14.2):** un aviso para los `ADMIN` en el panel de moderación.

Cuando se sume un sistema de notificaciones (centro de notificaciones en la app y email), estos avisos pasan a enviarse también por ahí. Los avisos dentro de la app se mantienen.
