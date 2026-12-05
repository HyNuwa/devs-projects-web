## Why

The Experiencias subject page checks the code via a separate alias endpoint before loading subject data. The subject endpoint already distinguishes current, renamed, and unknown codes.

## What Changes

- Resolve the subject code with one SSR request while keeping subject rendering, permanent redirects with the original query, and not-found behavior.

## Capabilities

### Modified Capabilities

- `academic-community/experiences`: resolve the subject code without a separate alias request.

## Impact

- Only the SSR route at `/experiencias/<código>`. The API and the standalone alias check for `/materias/<código>` are unchanged.
