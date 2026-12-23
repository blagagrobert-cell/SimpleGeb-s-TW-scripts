# Latest acceptance launcher implementation plan

**Goal:** Keep one saved acceptance quickbar entry current across candidate updates.

**Design:** A standalone bookmarklet reads the public GitHub acceptance ref without credentials/referrer/cache, validates a full commit SHA and loads only the immutable Library path. It rejects active panels, deduplicates overlapping clicks and reports lookup/CDN failures without stale fallback. Library source, version, hourly guard and frozen submission bytes remain unchanged. The owner explicitly requested this latest-on-launch behavior.

**Tech stack:** Existing README JavaScript quickbar and focused Node/jsdom tests.

- Add the separate acceptance snippet and installation/update instructions to README.
- Verify exact documented snippet selects the acceptance Library path and handles invalid references, failures, duplicate clicks and existing panels.
- Independently review and publish existing task PR; monitor final-head tests/publication, advance acceptance and monitor acceptance checks. Leave live unchanged.
