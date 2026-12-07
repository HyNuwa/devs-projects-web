# Review follow-up Kero results

Baseline frontend: `7d7058c3d732c1e59bb63ad9e9182122848f9b87`. Current implementation: PR 227 review follow-up.

20 screen/state/viewport combinations. Body/profile grid disabled only during measurement. Native focus/state walkers sampled on the six primary screen/viewport combinations (40-control cap); variants are static. General console errors were not exhaustively audited; page exceptions were listened for.

| Screen/state | Viewport | Text faults / measured | Control faults / measured | State faults / measured | Missing focus / walked | Small targets | Overflow |
|---|---|---:|---:|---:|---:|---:|---:|
| Perfil | 1440x900 | 0/105 | 0/0 | 0/63 | 0/3 | 0 | 0 |
| MisAportes | 1440x900 | 0/122 | 0/1 | 0/79 | 0/3 | 0 | 0 |
| Perfil | 390x844 | 0/103 | 0/1 | 0/61 | 0/9 | 0 | 0 |
| MisAportes | 390x844 | 0/119 | 0/2 | 0/79 | 0/6 | 0 | 0 |
| Perfil-visitor | 1440x900 | 0/101 | 0/0 | Not measured | Not measured | 0 | 0 |
| Perfil-empty | 1440x900 | 0/45 | 0/0 | Not measured | Not measured | 0 | 0 |
| Perfil-error | 1440x900 | 0/24 | 0/0 | Not measured | Not measured | 0 | 0 |
| MisAportes-empty | 1440x900 | 0/55 | 0/0 | Not measured | Not measured | 0 | 0 |
| MisAportes-error | 1440x900 | 0/37 | 0/0 | Not measured | Not measured | 0 | 0 |
| MisAportes-signedout | 1440x900 | 0/21 | 0/2 | Not measured | Not measured | 0 | 0 |
| Perfil-visitor | 390x844 | 0/100 | 0/0 | Not measured | Not measured | 0 | 0 |
| Perfil-empty | 390x844 | 0/44 | 0/0 | Not measured | Not measured | 0 | 0 |
| Perfil-error | 390x844 | 0/23 | 0/0 | Not measured | Not measured | 0 | 0 |
| MisAportes-empty | 390x844 | 0/52 | 0/1 | Not measured | Not measured | 0 | 0 |
| MisAportes-error | 390x844 | 0/34 | 0/1 | Not measured | Not measured | 0 | 0 |
| MisAportes-signedout | 390x844 | 0/20 | 0/2 | Not measured | Not measured | 0 | 0 |
| PerfilPersonalizado | 1440x900 | 0/126 | 0/0 | 0/69 | 0/3 | 0 | 0 |
| PerfilPersonalizado-visitor | 1440x900 | 0/122 | 0/0 | Not measured | Not measured | 0 | 0 |
| PerfilPersonalizado | 390x844 | 0/124 | 0/1 | 0/67 | 0/8 | 0 | 0 |
| PerfilPersonalizado-visitor | 390x844 | 0/121 | 0/0 | Not measured | Not measured | 0 | 0 |

Totals: `{"combinations": 20, "texts": 1498, "lowText": 0, "controls": 11, "lowControls": 0, "states": 418, "lowStates": 0, "focusWalked": 32, "missingFocus": 0, "pageExceptions": 0}`

The rejected-material file input received a visible navy boundary and focus ring after the control-contrast rule flagged the borderless control. Warnings remain listed in JSON (inherited small navigation text, spacing/radii, short card lines and heading balance); they are not presented as zero. Public badges show no earned dates; edition labels are existing badge names. Mobile public avatars measured 72x72, desktop 136x136.

The original implementation report is retained in the assets branch history at 916b0d5b5c39c7ab87c47c66fd9c555d4650871e; its 48 combinations are not counted as current follow-up proof.
