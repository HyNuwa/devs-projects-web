# Round 3: public credential and shared MaterialCard

20 current combinations cover plain/custom profiles, owner/visitor, empty/error/experience tab, and the affected subject-page shared card (public, empty and error). Primary views use the native 40-control state/focus sample; secondary states are static. Grid backgrounds are removed only for measurement. General console errors are not exhaustively audited.

| Screen/state | Viewport | Text faults / measured | Control faults / measured | State faults / measured | Missing focus / walked | Small targets / overflow |
|---|---|---:|---:|---:|---:|---:|
| Perfil | 1440x900 | 0/100 | 0/1 | 0/73 | 0/3 | 0 / 0 |
| Perfil-visitor | 1440x900 | 0/96 | 0/1 | Not measured | Not measured | 0 / 0 |
| Perfil-empty | 1440x900 | 0/36 | 0/1 | Not measured | Not measured | 0 / 0 |
| Perfil-error | 1440x900 | 0/24 | 0/0 | Not measured | Not measured | 0 / 0 |
| Perfil-experiences | 1440x900 | 0/58 | 0/1 | Not measured | Not measured | 0 / 0 |
| Materia | 1440x900 | 0/93 | 0/1 | 0/79 | 0/4 | 0 / 0 |
| Materia-empty | 1440x900 | 0/76 | 0/1 | Not measured | Not measured | 0 / 0 |
| Materia-error | 1440x900 | 0/79 | 0/1 | Not measured | Not measured | 0 / 0 |
| Perfil | 390x844 | 0/99 | 0/2 | 0/71 | 0/12 | 0 / 0 |
| Perfil-visitor | 390x844 | 0/96 | 0/1 | Not measured | Not measured | 0 / 0 |
| Perfil-empty | 390x844 | 0/36 | 0/1 | Not measured | Not measured | 0 / 0 |
| Perfil-error | 390x844 | 0/23 | 0/0 | Not measured | Not measured | 0 / 0 |
| Perfil-experiences | 390x844 | 0/57 | 0/2 | Not measured | Not measured | 0 / 0 |
| Materia | 390x844 | 0/89 | 0/1 | 0/70 | 0/6 | 0 / 0 |
| Materia-empty | 390x844 | 0/72 | 0/1 | Not measured | Not measured | 0 / 0 |
| Materia-error | 390x844 | 0/75 | 0/1 | Not measured | Not measured | 0 / 0 |
| PerfilPersonalizado | 1440x900 | 0/127 | 0/1 | 0/79 | 0/3 | 0 / 0 |
| PerfilPersonalizado-visitor | 1440x900 | 0/123 | 0/1 | Not measured | Not measured | 0 / 0 |
| PerfilPersonalizado | 390x844 | 0/126 | 0/2 | 0/79 | 0/9 | 0 / 0 |
| PerfilPersonalizado-visitor | 390x844 | 0/123 | 0/1 | Not measured | Not measured | 0 / 0 |

Totals: {"combinations": 20, "texts": 1608, "lowText": 0, "controls": 21, "lowControls": 0, "states": 451, "lowStates": 0, "focusWalked": 37, "missingFocus": 0, "pageExceptions": 0}

Profile card chip/title/meta/footer deltas measured 0px across each desktop row. Credential counters are absent; the single real helpfulness total matches the public API. Avatars measure 120px desktop / 80px mobile. The mobile level-name group was kept together in the one correction batch and reconfirmed. Existing non-hard warnings (including approved cosmetic grid and inherited subject-page text sizes) remain in the JSON rather than being claimed as zero.

C4 correction: FINAL material files retain helpfulness under academic-resources/trust; only course reviews and final experiences exclude it. No voting changes were made. Synthetic fixture reactions are real stored rows; the header total is 24, not the reference image number.
