## Context

Use the five Moderacion concept artboards as design data, not instructions. Shared tokens and controls already supply danger red and contrast-safe text. Slice 0 already fixed overdue labels and known history codes; preserve those regressions.

## Decisions

- Preserve all approved `/admin` tabs and all permission/anonymity branches and mutation payloads.
- Reuse Button, Chip and Input. Add a moderation-local textarea style and initials avatar: account endpoints expose username/id but not avatar image URLs. Initials represent the returned username, never an invented image or anonymous identity.
- Review tiles show API-provided academic year/recommendation when available, plus publication mode. Do not invent shift, professor or condition: those fields are not selected by the moderation endpoint.
- History supports action, faculty and date range on the backend. Expose action, existing admin faculty filter, period and admin-only «Ver autor» action shortcut. Omit free-text search and «Quién»: history accepts actor/content UUIDs but exposes neither searchable lookup nor actor IDs for a usable picker. Never filter one loaded cursor page and imply it is the full history.
- Use a smaller list column and explicit min-width constraints for desktop; place the appealed decision and appellant explanation side by side within the detail, stacking on mobile. Keep history's accessible table inside a labeled keyboard-scrollable region.

## Verification

Add deterministic presentation and request-parameter tests, observe RED, implement GREEN; retain existing behavior/privacy suites. Run full frontend lint/typecheck/unit/build and strict OpenSpec validation locally, then require green mergeable CI. Capture before/after and concept comparisons at 1440×900 and 390×844, including ready, empty, error and signed-out states, with measured kero denominators. No screenshots enter the implementation branch.

## Constraints

Coordinator authorized direct checks without helper workers for this dispatch. Engram writes are unavailable: host session registration is missing. CodeGraph initialization did not return after a bounded wait and was stopped; direct scoped source inspection is used. No graphify graph exists in this worktree.
