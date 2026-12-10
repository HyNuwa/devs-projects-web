# Design

## Context

See proposal.md. The approved Onboarding canvas uses the established Figtree/cream-grid/navy/blue design. Current APIs support private career declarations and idempotent materia following, not a stored cursada year. Registration already preserves a safe local return path.

## Goals / Non-Goals

**Goals:** Extend the existing access shell with a responsive, optional setup form and truthful preview. Keep all data session-owned through current APIs.

**Non-Goals:** No compulsory onboarding, backend or schema change, plan selector, fake resource/experience counts, inferred degree durations, public study preferences, or global personalization claims.

## Decisions

- Use `/onboarding` in the reduced-header route group. Registration hands off its sanitized destination; skip and successful save return there. Add an entry from «Mi carrera» for existing accounts. Ordinary login and email verification remain unchanged.
- Leave the access shell through native document navigation after success or skip, preserving the sanitized query and fragment exactly and loading fresh private settings/Mochila state. Production browser testing caught the SPA route cache duplicating `#mi-carrera` on return.
- Read the institutional tree for real universidad/facultad/carrera choices. Select singleton institutions only; never invent defaults for multiple choices. Render published career options as accessible radio tiles.
- Read the selected career's real placements for materia choices. Year buttons only filter these placements, explicitly not a profile field. Preserve staged selections across filters and discard them when the career changes. Ignore late responses from previous choices.
- Save only on «Guardar y entrar». Re-read current declarations, append the selected carrera as ACTIVE only when absent, and preserve every existing career/status. Respect the existing ten-career limit. Follow selected materias idempotently without removing any prior follows. Update ubicación state after career persistence.
- Existing follow selections are additive; copy explains that unselected materias already followed are unchanged. Follow failures keep the user on the page with an honest partial-save message and retry; success-only navigation prevents silent loss. Disable controls and skip while saving.
- Shared ErrorState handles read failures; the catalog can retry without reload. Empty catalog/subject states and optional subjects do not trap the student.

## Risks / Trade-offs

- Separate career/follow endpoints are not transactional → explain partial success and use idempotent retries; never claim rollback.
- Career replacement can race with a different tab → re-read immediately before saving and preserve existing choices; atomic concurrency control remains an existing API limitation.
- Large career catalogs → use simple native institutional selects and actual placement years; no extra data model or synthetic pagination.

## Migration Plan

Frontend-only deploy. Roll back the route, registration handoff and settings entry together; existing persisted declarations and follows remain compatible.
