# Concept illustrations

## Mochila concept parity (2026-12-08)

The owner reconfirmed ownership of the Mochila concept illustrations for this slice. `/mi-espacio/mochila` uses the existing `gato-mochila-vacia.webp` (460x457) in empty states and the following new lossless RGBA WebP at the original dimensions, without cropping or retouching, on desktop and mobile. The existing `hero-mochila.webp` (960x720) was inspected and remains available for its existing consumers; the open-backpack illustration matches the Mochila artboard instead. Source artboards: `Mochila.dc.html` and `MovilMochila.dc.html` in the owner's concept export. No third-party attribution is known to be required.

| File | Size (px) | Source | Source SHA-256 | Bytes |
|---|---|---|---|---|
| `hero-mochila-abierta.webp` | 900x485 | owner concept / `hero-mochila-abierta.png` | `290edd611f57f937fd8a5d914fb80e57a8e79939159fa6f3f40e46c4dba10383` | 37646 |

The illustrations in `public/assets/ilustraciones/*.webp` come from the owner's UI concept (concepto de UI del owner) and are used on the Portada (`/`), Clasificados (`/clasificados`), the browsing steps (`/universidades/**`), Buscar (`/buscar`, which reuses `gato-cargando.webp`) and Subir material (`/materiales/nuevo`, the same illustration). This record follows `openspec/specs/frontend/pixel-notebook-interface/spec.md` («Governed third-party and generated assets»).

- **Provider / creator**: concepto de UI del owner (artifact VwRuyScjfH3AjjpF2SPYaU), the «DevsProject · Home» canvas copied into `design/canvas/home/project/`.
- **Rights**: the owner confirmed the concept illustrations are theirs (2026-12-05). No third-party attribution is known to be required.
- **Acquired**: 2026-12-04 (change `home-concept-parity`); `gato-birrete-laptop`, `gato-idea` and `hero-tutoria` on 2026-12-05 (change `classifieds-concept-parity`); `hero-universidades` and `hero-ingenieria` on 2026-12-05 (change `browse-concept-parity`).
- **Modifications**: palette PNG converted to lossless WebP (RGBA, method 6) at the source size; no resizing, cropping or retouching. Width and height are fixed in `components/home/home-ui.tsx` (`illustrations`).
- **Consuming routes**: `/`, `/clasificados`, `/universidades/**` and `/buscar`.
- **Not adopted**: the concept's event flyers (`flyer-*.jpg`) and classifieds photos (`mini-*.png`) are mock data and are never shown as real content.

| File | Size (px) | Source | Source SHA-256 | Bytes |
|---|---|---|---|---|
| `hero-mochila.webp` | 960x720 | `design/canvas/home/project/hero-mochila.png` | `07d8d4aa027fd22964ca04b51e757946b5db7e1eb45e0ec3e8d9856a49592fbf` | 57294 |
| `gato-bocadillo.webp` | 440x352 | `design/canvas/home/project/gato-bocadillo.png` | `76b6281ff3d2eb4ba49a01e8f7f0950691621f9c55af689b51b59a21d570f44e` | 11904 |
| `hero-campus.webp` | 820x404 | `design/canvas/home/project/hero-campus.png` | `9db1afcde3db8e7fbe2e5934896d5150f713ac71226593de5ef41a3a6827aca6` | 54564 |
| `hero-clasificados.webp` | 1000x470 | `design/canvas/home/project/hero-clasificados.png` | `72ed09ef57456252ed9cb6898377b38fe66e97bd47d0522009885c6b0bf8674c` | 42072 |
| `gato-cargando.webp` | 420x408 | `design/canvas/home/project/gato-cargando.png` | `6fb8282685483d140a9e51bc7ff7628f16fa8f1f347b6ee1b63d95478c10762b` | 19810 |
| `hero-tutorias.webp` | 760x354 | `design/canvas/home/project/hero-tutorias.png` | `f27417113ec7ddc2f08fadd752d3e9ae140d228c833381de7e6f0bce16b54c65` | 32452 |
| `gato-checklist.webp` | 330x311 | `design/canvas/home/project/gato-checklist.png` | `f0f05f253dc570d612cb1d2d9081d8577081e565a91e3e8489324a4130447556` | 10136 |
| `gato-birrete-laptop.webp` | 360x275 | `design/canvas/home/project/gato-birrete-laptop.png` | `2aedb1a41686242057373db55ae432e92a97b2e1f45d7a40a549606490760644` | 9810 |
| `gato-idea.webp` | 300x298 | `design/canvas/home/project/gato-idea.png` | `023b89b9bb6236fadc04df3d2f35d174cd34a407e0d988d465e967ac50855abf` | 9452 |
| `hero-tutoria.webp` | 760x385 | `design/canvas/home/project/hero-tutoria.png` | `1e5f39d44b51fd6fc69fd59fdda13f667a809ee1da752429b20224a5e7d13160` | 23004 |
| `hero-universidades.webp` | 840x439 | `design/canvas/home/project/hero-universidades.png` | `457b06f6799eea8507efeb2496f9ba60696a70535b452409f0fafc79ed4ea78f` | 27002 |
| `hero-ingenieria.webp` | 820x410 | `design/canvas/home/project/hero-ingenieria.png` | `87cd22ffbae28ee46c5ba142975b429ae22b5b7d8aa4b2629b9c77ad251c830b` | 36336 |

## Access and shared states (2026-12-06)

Owner permission above also covers these decoded concept illustrations, acquired for `auth-states-concept-parity`. Source PNGs match the committed concept files; lossless RGBA WebP at original dimensions, no crop or retouch. Consuming routes: `/auth/**`, 404 and all callers of shared empty/error panels. Existing `hero-mochila`, `gato-bocadillo`, `gato-idea`, `gato-cargando` and `gato-checklist` are reused.

| File | Size (px) | Source | Source SHA-256 | Bytes |
|---|---|---|---|---|
| `gato-mapa.webp` | 453x460 | `design/canvas/home/project/gato-mapa.png` | `c9afb2093722beae257f8ee269a7897dd9216994233cdab80ef053c4e02d8399` | 105092 |
| `gato-mochila-vacia.webp` | 460x457 | `design/canvas/home/project/gato-mochila-vacia.png` | `5d6552e48e30018a2d4b1885c50457a464738387729a1dd9d24b309fa06ceb15` | 123768 |
| `gato-desenchufado.webp` | 449x460 | `design/canvas/home/project/gato-desenchufado.png` | `3b0229401d7854523bedc41004ce23c86dafc320c14c2d7337141a5e1613612e` | 105590 |
| `gato-etiqueta.webp` | 460x454 | `design/canvas/home/project/gato-etiqueta.png` | `b3d716c8ac6e76403893163cf93ca79dffb6e70783c0752802cd133905804ac2` | 126834 |
| `gato-escribe.webp` | 300x295 | `design/canvas/home/project/gato-escribe.png` | `b85e89075a201a45c606b556932105afb02ad3e458561ea5d808d6e814a36fd6` | 11106 |

## Events concept parity (2026-12-07)

`eventos-concept-parity` reuses the already registered, owner-authorized `hero-campus.webp` (820x404) on `/eventos` and `/eventos/calendario`, including compact mobile heroes, and `gato-idea.webp` (300x298) in event form tips. These are the same unmodified derivatives recorded above; no new artwork, crop or rights source is introduced. The source artboards are `EventosListado.dc.html`, `EventosMes.dc.html` and `CrearEvento.dc.html` in the owner's concept export.

## Mi espacio concept parity (2026-12-07)

Owner-confirmed artwork from the UI concept export, used on settings and contributions at desktop and mobile widths. Lossless RGBA WebP conversion at original dimensions; no crop or retouch. The owner confirmed these illustrations are theirs. No third-party attribution is known to be required. The `insignia-*.svg` concept art was inspected but not imported: the approved gem badge system remains unchanged.

| File | Size (px) | Source | Source SHA-256 | Bytes |
|---|---|---|---|---|
| `gato-engranaje.webp` | 460x437 | owner concept / `gato-engranaje.png` | `7a7e5dc3295e0b761edc18eb762026f123ae7ffaefd5bd2910e73e28d52a7cd9` | 126384 |
| `gato-trofeo.webp` | 240x216 | owner concept / `gato-trofeo.png` | `351f51aff8a36b693f18d6419f8eb1454f4b76601060181f3ede6a29ab79dd15` | 8022 |

## Help concept parity (2026-12-08)

`ayuda-concept-parity` reuses the already registered, owner-authorized `gato-checklist.webp` (330x311) on `/normas`, `gato-trofeo.webp` (240x216) on `/puntos`, and `gato-idea.webp` (300x298) plus `gato-bocadillo.webp` (440x352) on `/ayuda/preguntas-frecuentes`. Sources are the owner's `Normas.dc.html`, `AyudaPuntos.dc.html` and `AyudaFAQ.dc.html` concept artboards. The owner reconfirmed ownership for this slice. These are the same lossless derivatives recorded above, displayed at responsive sizes without cropping or retouching; no new image, third-party source or generated artwork is introduced. Existing approved gem artwork remains unchanged.
