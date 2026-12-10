## Context

`design/canvas/home/project/AyudaTerminos.dc.html` is the source for the layout and draft wording. `docs/README_SECURITY.md` calls for legal review. The existing public help pages provide the screen components and responsive conventions.

## Goals / Non-Goals

- Match the canvas's readable, illustration-free hero, draft notice, index, and terms/privacy grouping using shared components and tokens.
- Make the page reachable without an account and make index targets work at desktop and mobile widths.
- Do not introduce approved legal terms, registration consent, new data operations, or new policy claims.

## Decisions

- Use `/ayuda/terminos` under the public site layout, with a static server page and no new fetch or client state.
- Make the shared help hero art optional. Reuse the section index and focus styles; use normal fragment navigation, with a compact index above the copy on mobile and a sticky index beside it on desktop.
- Add the footer link and a related FAQ link. Do not add a link beside registration or imply terms acceptance.
- Show the canvas's draft notice. Carry forward wording supported by the repo or current behavior, leaving the unsupported promises and mock date out. Call out the full draft, especially the content permission language and omissions, for Facundo's review.

## Risks / Trade-offs

- The screen is public after merge, but its copy is not an approved policy. The in-page notice and review request make that distinction explicit.
- Account export/deletion, contact and executed retention policies require separate evidence and cannot be inferred from the mockup.
