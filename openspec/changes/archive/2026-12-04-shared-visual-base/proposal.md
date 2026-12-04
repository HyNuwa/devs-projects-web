## Why

The owner's goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit found that colors, fonts and the header already match, but every screen still differs in the same shared pieces: the footer, the content width, the breadcrumb, the titles, the shadows, the secondary button, the form options, the stars, and leftovers from the old design (square corners and monospace labels). Fixing these shared pieces first moves every screen toward the concept at once and avoids redoing work in the per-screen slices.

## What Changes

- Wave footer in the concept's style that keeps the required content: brand, description, primary destinations, Subir material, Normas and year. Access routes (`/auth/**`) still have no footer.
- Shared `page-container`: 1312px of content inside 64px side margins, the same frame as the header.
- Breadcrumb as the concept's white bar with a navy outline and a map icon; four form screens move from "← Volver" links to it.
- Shared two-tone `PageTitle` with a decorative orange dot, applied where titles already used a dot.
- Tokens: concept pastels, accent lime, destructive red `#B42318`, and a 6px solid shadow (`shadow-pop-lg`) replacing hand-written 5/6px shadows.
- Secondary (outline) button with a navy border; destructive button in the destructive red.
- Form options rounded and white; stars gold with a navy outline.
- Remove monospace labels and square-corner leftovers; the design-token check now rejects them, hand-written solid shadows and the old 1180px width.
- Specs: the footer's link list matches the shipped Eventos and Clasificados destinations, and the account menu lists Tu progreso.

Not in this change: per-screen recomposition (Portada, Clasificados, Materias, etc.), the concept's cat and hero illustrations (they need recorded provenance and rights first), and anything in the audit's conflict list C1-C9.

## Capabilities

### Modified Capabilities
- `frontend/app-shell`: footer style and links; account menu lists Tu progreso.
- `frontend/visual-identity`: new tokens, shared container, title and breadcrumb pieces, control styling and the extended design-token check.

## Impact

Frontend only: `styles/tokens.css`, `app/globals.css`, the design-token check, shared UI components and the screens that adopt them. No backend, API or data change.
