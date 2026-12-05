## Why

The UI parity audit (slice 0) found defects that are visible today, independent of the redesign:

- `/materias/[codigo]` is wider than a 390px screen when «Más útiles este cuatrimestre» lists long titles, so its content is cut off with no way to scroll.
- On `/experiencias` the handwritten note sits on top of the cat illustration.
- The moderation history shows internal codes (`SUSPENSION_PROPOSED`, `SUSPENDED`, `MUTED`, `WARNED`, `NEW_ACCOUNT`).
- An overdue hidden caso shows «Vencido» in the list but «Quedan 0 h» in its detail.
- Tu progreso says profile personalization «llega pronto», and `/puntos` says levels «va a desbloquear» it, although both already exist.
- Sign-in and registration show Google, Discord and GitHub buttons that do nothing; the backend supports only email and password. Registration suggests the username «john_doe».

## What Changes

- Keep the «Más útiles» list within its column, so the materia page fits narrow screens.
- Give the Experiencias illustration column room for the note beside the cat.
- Name every history action and every revisión previa reason in plain Spanish.
- Mark an overdue caso «Vencido» in its detail too, and never show «Quedan 0 h».
- Present-tense texts that send the student to the profile to choose what is unlocked.
- Remove the provider buttons from sign-in and registration, and use a Spanish example username.

No visual redesign: spacing, colors and components stay as they are.

## Capabilities

### Modified Capabilities

- `frontend/app-shell`: a materia page fits a 390px screen even with long titles.
- `moderation/cases`: the history uses plain words; overdue casos are «Vencido» in the detail.
- `security/authentication`: sign-in offers only the methods the backend supports.

## Impact

Frontend only: `SubjectHub`, `ExperiencesLanding`, `HistoryPanel`, `CasesPanel`, `ProgressPage`, `/puntos`, `LoginForm`, `RegisterForm`, their tests, and one UI e2e test. No API, schema or URL changes.
