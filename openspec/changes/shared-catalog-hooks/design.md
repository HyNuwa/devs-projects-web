## Context

Events and classifieds share faculty options. The classifieds listing and notice form share a tutoría-only subject request.

## Goals / Non-Goals

- Remove the screen-to-screen dependencies for both hooks.
- Do not change fetch timing, retry state, or rendering.

## Decisions

Extract each hook into its own client module in `apps/frontend/src/lib`. Move the faculty option type with its producer, and have consumers import directly from the shared modules. Keep the existing state and effect logic, including the subject hook's lazy activation.

## Risks / Trade-offs

Import and mocking changes could break a consumer even if the hooks are unchanged. Cover the shared contracts directly and retain the consumer tests.
