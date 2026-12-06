## Context

Visual authority: SubirMaterial and MovilSubir artboards, audit rows 14 and 47. Existing frontend accepts one file and posts multipart metadata. AuthGuard already preserves the full return URL through login.

## Goals / Non-Goals

Goals: a short, fully visible form; searchable real subjects; selected-subject context; compact responsive file and type controls; accessible errors and real publication outcomes.

Non-goals: backend changes, multi-file publishing, plan selection, invented academic data, changing authentication or moderation, archive in this PR.

## Decisions

- Use a full focus-route page rather than drawing the concept's inert subject-page backdrop. Keep shared header and wave footer.
- Desktop uses a subject column beside file and metadata; mobile collapses a selected subject with a Change action. Selection always uses loaded subjects and accepts initialSubjectId only when present in the response.
- Reuse materialTypeStyle for seven native radio choices. Keep all fields visible before file selection, replacing the wizard.
- Keep a single accessible native file input with working drag/drop, replacement and removal. Show actual filename and size only, not invented page counts or upload progress.
- Optional ciclo and turno map to existing backend fields; professor options come only from the selected subject's real hub data. Omit absent values from FormData.
- Preserve the title minimum, extension allowlist and 25 MiB limit. Keep duplicate, daily-limit, prior-review and published outcomes. Published is not academically approved.
- Review refinement: the existing public institution tree and published carrera browse responses provide real placement years. Load carrera pages with bounded fan-out, group by career/year and order subject codes numerically; the browse endpoint itself sorts names and does not expose an explicit plan-position field. Missing placement data is labelled unknown rather than inferred. No backend contract changes.
- Mobile uses an actual viewport-fixed publish bar with safe-area clearance, separate static publication guidance and the existing focus-route navigation policy. Type icons reuse additive color roles from materialTypeStyle; existing callers retain their behavior.
- Neither title nor description currently has a maximum in the form schema or creation DTO. Do not add artificial counters or new validation limits.
- Screenshots live only on the orphan pr-assets/ui-subir branch; validation notes and comparisons belong in the PR body, not the application tree.

## Risks / Trade-offs

Single-file support intentionally differs from the concept because the backend endpoint is singular. A longer mobile page is acceptable to preserve the 44px target and 14px text floors. Optional professor failure must not block required contribution data.
