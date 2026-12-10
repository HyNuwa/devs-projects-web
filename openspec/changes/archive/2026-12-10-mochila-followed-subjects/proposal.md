## Why

Students need their own followed materias in the private Mochila, with real resource counts and a clear indication of new public contributions since their last visit. This is the second PR of the owner-approved five-part chain, based on PR #235 rather than main.

## What Changes

- Add authenticated follow/unfollow and subject-visit recording, private to each session owner.
- Add Materias que sigo to Mochila, with current public resource counts, Al día / N novedades and an unfollow action; expose the follow toggle on the materia page.
- Store follows and the last viewed time in a reversible, separately tested PostgreSQL 18 migration.
- Derive novelty only from currently public materials and public experiences. The coordinator requested first-public timestamps when already available; none exists in these models, so use the explicitly authorized createdAt fallback and disclose its limitation. Never use restoration time or add a content timestamp solely for this.

## Capabilities

### New Capabilities

- `study-space/subject-follows`: Private followed materias, visit tracking and derived unread contribution counts.

### Modified Capabilities

None. Existing public materia and profile response contracts remain unchanged.

## Impact

Subjects module, a new private follow relation, Mochila and the materia-page action area. No global notifications, public follower list, plan selectors, tutor ratings or public profile fields. PR1 remains unmerged; this PR targets `HyNuwa/ui-parity-mochila-slice`.
