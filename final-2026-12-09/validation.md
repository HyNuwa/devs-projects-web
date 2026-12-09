# Validación de Mochila · PR5

Probé el árbol de trabajo con la corrección de paginación de PR5, en Chromium a **1440×900** y **390×844**, con Next y Nest locales y PostgreSQL **18.1** descartable (`C.UTF-8`, UTC). Usé cuentas y archivos sintéticos persistidos. Las respuestas exitosas provinieron de la API real; solo intercepté las dos fallas de red indicadas. Las imágenes son capturas de un viewport, no de página completa.

| Comprobación | Resultado en ambos tamaños |
| --- | --- |
| Novedades e impacto inicial | Cuatro novedades públicas después de la última visita a la materia, paginadas 3+1. Material oculto y material antiguo con cambio de estado posterior no aparecieron. Primera visita con dos votos persistidos: «2 personas», sin «más». |
| Impacto posterior | Al pasar de 2 a 4 votos apareció «2 personas más». Con 4→4 y 4→1 no apareció la línea. PostgreSQL confirmó la actualización del snapshot a 1. |
| Paginación y seguimiento | `Tab` hizo visible el foco en «Siguiente» y `Enter` abrió la segunda página; también probé controles por toque en móvil. Al dejar de seguir Programación II desde página 2, Mochila pidió página 1 y mostró las tres novedades restantes, quitó el paginador y no envió otro POST de visita. Volver a seguir desde la materia se reflejó al volver a Mochila, sin resucitar publicaciones anteriores. La grabación muestra además que el impacto inicial permanece visible durante la transición. |
| Vacío y sesión cerrada | La segunda cuenta, sin seguimientos ni votos, mostró «Estás al día». Sin sesión los dos endpoints privados devolvieron `401` y la ruta redirigió al inicio de sesión. |
| Errores por separado | Aborté solo la solicitud de novedades, y luego solo la de impacto. En cada caso apareció un solo error, el otro endpoint continuó operativo y «Reintentar» recuperó la respuesta real al quitar la intercepción. |
| Destinos y regresión | Los tres enlaces abrieron el visor del material correcto y los detalles de cursada y final correctos. El PDF local devolvió `200`; la captura móvil muestra el archivo renderizado. El recurso guardado siguió abriendo y apareció en su colección. |
| Privacidad | Ambos endpoints rechazaron el intento autenticado de indicar otro `userId` (`400`). Los payloads privados verificados no incluyeron identidades de votantes; ambas lecturas válidas usaron `private, no-store`. El perfil público de la cuenta con datos tuvo el mismo payload como visitante y como otra cuenta, sin panel ni datos privados en la UI. No se ejecutó una build separada del perfil anterior para comparar píxeles. |
| Medición directa | Sin desbordamiento horizontal del documento. Panel de 352 px con margen interno de 20 px en escritorio; panel de 358 px con margen interno de 16 px en móvil. Mínimos de 44 px por eje para controles habilitados medidos y 6,15:1 para las muestras de texto del panel. Kero no estaba disponible; no se presenta esta medición como auditoría Kero ni como certificación de accesibilidad completa. |

### Escritorio · comparación visual

| 🔴 Antes (referencia histórica) | 🟢 Después (captura nueva) |
| --- | --- |
| ![Antes · 1440×900](https://app.devin.ai/attachments/db60c546-333d-4482-aa68-a12f8a64fc33/before-mochila-1440.png#w=1440&h=900) | ![Después · primer impacto · 1440×900](https://app.devin.ai/attachments/0d5c5c73-32cb-46d8-b8dd-5c95ce27e529/populated-first-impact-1440.png#w=1440&h=900) |

### Móvil · comparación visual

| 🔴 Antes (referencia histórica) | 🟢 Después (captura nueva) |
| --- | --- |
| ![Antes · 390×844](https://app.devin.ai/attachments/9a40e427-abb6-41ac-b6d0-3d90e47f5965/before-mochila-390.png#w=390&h=844) | ![Después · primer impacto · 390×844](https://app.devin.ai/attachments/0cc0d922-b8c1-41a6-aa7d-25e2769f0cf0/populated-first-impact-390.png#w=390&h=844) |

Las referencias «antes» y los conceptos se extrajeron de `origin/pr-assets/mochila-pr5`: no son nuevas ejecuciones. Las capturas de detalle nuevas se desplazaron hasta el panel, por lo que el encuadre no es idéntico al de las referencias. Conceptos originales: [escritorio](https://app.devin.ai/attachments/67546ee6-29bd-4b9d-9aaf-937845305512/concept-mochila-1440.png#w=1440&h=1890) y [móvil](https://app.devin.ai/attachments/de1483c5-3ba7-47e2-a929-9ed346b9213b/concept-mochila-390.png#w=390&h=1140). El concepto orientó la ubicación y el estilo del bloque, no los datos ni los módulos fuera del alcance.

### Corrección de paginación · tres novedades luego de dejar de seguir

| 1440×900 | 390×844 |
| --- | --- |
| ![Paginación corregida · escritorio](https://app.devin.ai/attachments/b9ef992b-c4ec-472b-8476-c5b306e90e4f/unfollow-page-reset-1440.png#w=1440&h=900) | ![Paginación corregida · móvil](https://app.devin.ai/attachments/101d7065-e16f-4038-88cb-bb4a0aa4269f/unfollow-page-reset-390.png#w=390&h=844) |

El resto de los PNG, en pares por tamaño, y el log de aserciones están en la carpeta de evidencia de la [sesión](https://app.devin.ai/sessions/ed1aa92439844330a426119941f7d6f3).
