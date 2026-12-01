## Why

Students use scattered chats to find second-hand study supplies and tutoring. The approved Clasificados canvas gives them a dedicated place to discover and publish both, with clear rules and private contact details.

## What Changes

- Add Clasificados on desktop and mobile, with one form for **Vendo**, **Busco**, **Ofrezco tutoría** and **Busco tutor**; offer a mixed feed, category and tutoring filters, avisos, a tutor ficha, private saves and a search group.
- Let the author manage, pause and renew a notice from Mis envíos and close a sale as sold. After 30 days without renewal a notice leaves public views; tutoring offers show an in-app confirmation prompt, never an email.
- Allow direct WhatsApp, Telegram or email contact only after a signed-in viewer chooses «Contactar» on an available notice. DevsProject does not handle payments, reservations or transactions.
- Apply existing publication and case rules, plus notice checks for duplicate posts, suspicious links, rate and photos. Deny public access to photos when the notice is non-public, retaining them for authorized moderation and restoration.
- **Out of scope:** tutor opinions, ratings, «Mejor valorados», points or badges for tutor opinions, points for posting an aviso, email reminders, a photo retention duration, changes to legacy event flyers, and changes to existing deletion/case behavior.

## Capabilities

### New Capabilities

- `classifieds/publishing`: four notice intents, author actions, 30-day lifecycle, automatic checks and protected media.
- `classifieds/discovery`: listings, search, detail, private saves and contact disclosure.

### Modified Capabilities

- `frontend/app-shell`: Clasificados is a primary desktop and mobile destination.
- `moderation/publication`: the shared status, Mis envíos and Normas cover avisos.
- `moderation/cases`: public avisos are reportable.
- `moderation/scope`: a caso of an aviso uses the aviso's facultad.

## Impact

- Prisma schema and additive migration; a NestJS module; shared moderation, submissions and search integration.
- New Next.js routes and components, a private contact request, responsive navigation, and community rules.
- Update the database, moderation, frontend and roadmap docs. Verify with guarded PostgreSQL 18 migration/API suites, component tests, and real Chromium E2E.
