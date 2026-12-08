# Before-capture source

All six before sets were recaptured from the complete archived frontend at origin/main `7d7058c3d732c1e59bb63ad9e9182122848f9b87`, running separately from the PR frontend against the same disposable fixture API. No PR component was swapped into the baseline app.

| Screen | Main route | PR route |
|---|---|---|
| MenuAvatar | / (homepage, menu open) | / (homepage, menu open) |
| Perfil / PerfilPersonalizado | /usuarios/user | /usuarios/user |
| Configuracion | /profile/me | /mi-espacio/configuracion |
| TuProgreso | /mi-espacio/progreso | /mi-espacio/progreso |
| MisAportes | /profile/me#mis-envios (scrolled to section) | /mi-espacio/aportes |

`before-*` and `after-*` primary PNGs are exact viewport captures: 1440x900 and 390x844. `review-full-*` are separate full-page supplements, not replacements. Concept images are the owner's existing artboards. Mobile comparison columns fit the desktop concept artboard inside a mobile-width reference column, without claiming it is a separate mobile design.

The customized profile uses actual cosmetic choices and pinned contributions from the same fixture account; the plain profile clears those choices through the existing API. No counts are invented in UI code.

## Owner follow-up

The verified main-before images remain unchanged. Latest Perfil, PerfilPersonalizado and MisAportes after captures use a newly seeded disposable cluster; sample titles/status counts may differ from the earlier fixture snapshot, never from invented UI values. Other screen captures are unchanged. owner-full-* supplement exact viewport after PNGs. The provided owner-profile-reference.png is comparison evidence only; its cover art is not shipped. No dependency junctions were created.

## Round 3

Main-before images stay at the previously verified baseline. The refreshed plain/custom profile after images and r3-full-* supplements use a new disposable seeded cluster with actual helpfulness records. The existing shared subject MaterialCard is also captured at both viewports. Reference images owner-credential.png and owner-cards.png are design evidence only, not shipped assets. All new viewport PNGs measure exactly 1440x900 / 390x844. No junctions were used.
