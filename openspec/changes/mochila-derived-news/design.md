## Context

PR5 is based on PR238 final fb0625c18cd05a69d1aab20ad55572f0c3623725, all six checks green and MERGEABLE/CLEAN. The concept places compact news rows in the right column and before saved content on mobile. Materials, CourseReview and ExamExperience have no first-public timestamp. SubjectFollow already holds lastViewedAt. Classified discovery already supports saved=true with items/tutoring tabs and session-derived ownership; there is no separate tutor entity to add.

## Goals / Non-Goals

**Goals:** Real private derived reads, atomic net-impact reference, compact responsive rows, cheap reuse of saved notice APIs.

**Non-Goals:** Global notifications, a persisted news queue, voter disclosure, new publication timestamps, tutor ratings, academic plan selectors, public profile changes.

## Decisions

- GET /me/mochila/news reuses current public visibility and each subject follow window in a parameterized UNION query, with deterministic createdAt/kind/id ordering and bounded pagination. No visited marker is written by this read. Experience rows expose only kind, ID, date and subject; not comments or authors.
- POST /me/mochila/visit accepts no owner or filter input. One transaction takes a per-owner advisory lock, reads current owned-material totals and previous private counters, derives positive lines and replaces counters. Snapshot table has owner/material FKs, cascades and nonnegative count; a separate private visit marker has an owner FK/cascade. Current visibility gates returned lines, while private unavailable-material counters may still advance. No material/voter identity list is stored in the snapshot.
- The impact response is a short latest3 summary ordered by material creation and ID, plus an actual number of positive contributions. All owned-material counters advance for the visit; omitted summary entries link to existing Mis aportes, not a notification inbox. Only the first Mochila visit uses positive totals without “más”. A private owner visit marker also records an empty first visit; materials added after any prior visit use a zero baseline when missing and report a positive increment with “más”. A material becoming public later may therefore use its stored reference, not a fake first-public event.
- React memoizes the visit promise for the committed Mochila mount, including StrictMode effect replay. Failed requests may retry; successful reads are not silently reissued when news pagination/retry runs. Separate news and impact error boundaries do not invent empty states. Cross-tab visits serialize; a second visit may correctly have zero increment.
- News is first in DOM and mobile layout, right-column first on desktop; the main study stack and existing events/submissions stay coherent without CSS/tab-order reversal. Rows use14px minimum copy and44px links/actions. Empty states reuse the owner's cat.
- Guardados notice tabs reuse listNotices(saved=true, tab=items|tutoring) and saveNotice. No backend modification, new global save state, totals or ratings. Tutorías includes the existing tutoring offer/request domain rather than pretending there is a separate tutor directory.

## Confirmed product decisions

Owner: “Confirmado: incremento neto desde la visita anterior a Mochila, con un contador privado por aporte (snapshot del total al ver la Mochila). Primera visita: total actual sin «más». Mostrar la línea solo si el número es mayor que 0 (si bajó o quedó igual, no aparece), y nunca quién marcó Me sirvió.”

Earlier owner: use first-public time if already present, otherwise createdAt and disclose it instead of adding a column solely for this. Current-public queries cannot recover historically late first publication; this known fallback is disclosed, not hidden. Restored old content remains old.

## Risks / Trade-offs

Additive snapshot migration is reversible and tested on disposable PostgreSQL18. No timestamps are reinterpreted as publication time. Snapshot baseline records visits rather than guaranteed delivery of every summary line; a lost HTTP response can still represent a visit, and retry never reconstructs fictional missed impact. The no-helper dispatch prevents an independent agent review; deterministic HTTP/concurrency/privacy tests and CI remain required, without claiming independent approval.
