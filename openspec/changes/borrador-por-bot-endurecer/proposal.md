## Why

Plan-reading prompts mix instructions with page-controlled fields, and concurrent readings can pass the daily cap before they are on record. A single reading can also make four Gemini requests or submit a PDF without a page limit.

## What Changes

- Send plan content and context as structured data, separate from Gemini's instructions.
- Reserve the daily slot before any fetch or AI work; keep the existing append-only history.
- Allow no more than two Gemini requests per reading, do not retry invalid responses, and reject PDFs over 100 pages before sending them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-structure/plan-reading`: separate page data from instructions and enforce the source and spending limits.

## Impact

The backend plan reader, a reservation-table migration, and backend tests. No UI or catalog publishing change.
