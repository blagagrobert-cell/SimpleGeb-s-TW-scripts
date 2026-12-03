# Acceptance request settings implementation plan

**Goal:** Restore the owner-requested configurable request pace in the Library acceptance candidate, defaulting to 50 ms and 32 requests.

**Design:** Reuse the existing edition-profile controls with descending intervals 300, 100, 50, 25 ms and concurrency 64, 32, 18, 6, 3. Preserve the Library hourly world-collection guard, isolated settings, same-origin reads and explicit loading. These settings are submitted for review, not represented as approved numerical limits. Existing saved valid Library settings remain respected; first use defaults to 50/32.

**Architecture:** Change the Library edition manifest and actual-output assertions; no ranking, scheduler, pagination, cache or recovery algorithm changes. Version both generated scripts as 0.10.8. Retain the historical v0.10.7 packet and freeze new bytes/evidence in a v0.10.8 packet.

**Tech stack:** Existing JavaScript edition builder, Node tests/jsdom/fake-indexeddb and Python packaging.

- [x] Restore Library profile controls and verify actual output defaults, selectable values and request bounds.
- [x] Update current documentation, retaining historical candidate evidence.
- [x] Build/check outputs and run affected artifact, settings and hourly tests.
- [x] Freeze the source commit/hash; validate exact 402-page ranking completeness and package v0.10.8.
- [ ] Review, publish the existing task PR, monitor CI/publication, advance acceptance and monitor acceptance CI. Leave live unchanged.

Live Beta execution and game-team acceptance remain pending; author submission and licence acceptance are manual. No additional permission is required for this owner-directed restoration.
