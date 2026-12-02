## Context

See proposal.md. Login already consumes a validated redirect, but AuthGuard does not provide it. Registration and auth cross-links lose it. Upload currently receives no subject context. Forum tables were removed by an existing migration, while mock frontend pages remain.

## Goals / Non-Goals

Preserve an intentional same-origin destination without introducing an open redirect. Remove the forum, rather than hiding it, and leave community features that are still in the product intact. Do not implement the audit's P2/P3 navigation proposal or redesign forms.

## Decisions

- Reuse the existing local-path validation and capture the complete browser location in the guard effect. Replace the protected page in history to avoid a Back redirect loop.
- Encode one redirect value in links between auth forms. Carry the optional local destination in the reset email; reset returns to login, which remains responsible for authentication.
- Pass the upload subject id in the URL and validate it against fetched subjects before selecting it. Unknown ids leave the required selector empty and editable. Do not submit an unlisted URL value.
- Delete abandoned forum pages, components and unused home/demo pieces referencing them. Prefer a normal 404 to a misleading unrelated redirect. Preserve historical migrations and audit records.
- Use publication language only for availability, never academic correctness. Do not change moderation or material API states.

## Risks / Trade-offs

- Old forum bookmarks stop working → standard not-found page, consistent with the owner's explicit no-replacement decision.
- Async subject options → apply only a valid initial choice after loading; retain user edits after that.
- Redirect URLs are user-controlled → validate at navigation boundaries and in email construction, encode query values, reject external/protocol-relative/backslash destinations.

## Migration Plan

Deploy optional backend redirect support with the frontend; existing recovery requests still work. No schema change. Roll back the commit if required. Do not merge without owner approval.
