# Contribution UI parity evidence

Audit screens 14 (SubirMaterial) and 47 (MovilSubir). Owner goal: "la app deberia asemejarse lo mas posible al concepto que tenia de la UI".

| Viewport | Concept | Before | After |
| --- | --- | --- | --- |
| 1440 × 900 | [Concept](concept-desktop.webp) | [Before](before-desktop.webp) | [After](after-desktop.webp) |
| 390 × 844 | [Concept](concept-mobile.webp) | [Before](before-mobile.webp) | [After](after-mobile.webp) |

Full-page screenshots use the stated viewport widths and heights. Concept captures are from the owner's audit, not regenerated or edited. Local captures use the repository's isolated seed catalog and a user-entered text-file fixture, never hard-coded production data. The focus shell and wave footer remain; the concept's static background page, multiple-file UI, plan selector and exact points are intentionally not reproduced.

## Measurements

Kero `scripts/checks.js` was evaluated with the body grid temporarily disabled and restored before screenshots. Normal, empty-form, no-match, subject-load-error and file-error states at both viewports produced **0/896** low-contrast text samples, **0/55** low-contrast measured controls, no horizontal overflow and no locked zoom. Native and text-only controls are separate from that measured-control denominator.

Inherited warnings: mobile shell skip-link and footer Inicio targets and a 12px location label. The unchanged signed-out login destination has **0/23** low-contrast text samples but **4/4** low-contrast measured field boundaries across the two viewports and four undersized mobile targets. These findings are outside this upload-only redesign; the audit is not claimed to pass for that unchanged page.

Sixteen real Tab stops remained visible; the ten changed-form stops showed a 3px outline. Reduced-motion reload showed no running form animations. Fresh production console and an actual isolated upload produced no console errors. Forced hover/focus contrast on every control was not measured.

Complete local reports, scripts and logs are preserved in ignored `.audit-logs/subir-material/`; the isolated database is never the development or production database. The OpenSpec change remains active for a separate archive PR after merge.
