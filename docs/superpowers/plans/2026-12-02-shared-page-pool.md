# Shared page pool implementation plan

**Goal:** Implement the three authorized optimizations while preserving complete ordered ranking validation, the global 300 ms start interval, and at most three active requests.

**Architecture:** Keep the standalone script and existing request gate. Give the gate a global response/body concurrency limit; bounded per-source lookahead may use otherwise idle slots after ordinal page size and count are verified. Each source moves directly from its own discovery into collection. Cache tribe option DOM until its underlying model changes.

**Spec:** User instruction in this chat: implement pooled requests, independent source discovery/collection and unchanged dropdown reuse, keeping pace and complete/correct rankings.

**Added scope:** Later user instruction: a tiny table of the viewer's actual current-day Total/Plundered/Scavenged values between pagination and the historical ranking. Native saved pages expose only their selected category's personal `My score today` field, so fresh resource pages are required.

**Further addition:** Include Villages plundered today as a separate count. The total remains resource-only; native loot_vil has the same personal-score structure. Standalone today refresh uses three category pages; a resource-only world refresh needs one extra personal village page after its main requests drain.

## Constraints and review focus
- Maximum three actual fetch/body requests; minimum 300 ms between all actual starts, including probes.
- Prefetch only verified regular pagination, bounded to a few pages; unknown layouts remain sequential.
- Consume and validate native next links in source order. Discovered counts are hints, never a truncation boundary.
- Abort/drain queued and in-flight work on errors/cancellation; no partial cache or complete result.
- Preserve seed previews, missing-source flags, cache modes, page limits, context URLs and global rank semantics.
- Exercise out-of-order bodies, slow discovery, growing/shrinking boundaries, clamping, duplicate players, gaps and failed/aborted prefetched work.

## Task 1 — shared loader slots and per-source pipeline
Files: scripts/combined-records.js loadRankings; tests/parallel.test.cjs and focused scheduler tests.
- [x] Add failing deterministic tests for spare-slot reuse and collection before another source finishes discovery.
- [x] Add scheduler slot accounting/deduplication and bounded verified lookahead; prioritize required/discovery work over optional lookahead where necessary.
- [x] Run each source discovery then collection without the all-source discovery barrier.
- [x] Consume results in native order and drain all prefetched work before settling; preserve fatal errors and serial fallback.
- [x] Validate spacing, global limit, cancellation/timeout, changed counts, malformed pages and result equality with sequential loading.

## Task 2 — reuse tribe options
Files: scripts/combined-records.js mount/updateTribeFilter; tests/tribe-selector.test.cjs.
- [x] Observe existing option nodes through pagination/search/view/filter changes and test refresh/preview invalidation.
- [x] Rebuild options only when underlying tribes or missing-selection placeholders change; keep control state and visibility updates independent.
- [x] Validate selected own tribe, global/tied ranks, provisional previews and refresh updates.

## Task 3 — review, evidence and publication
- [x] Review both changes independently, fixing correctness issues with scoped checks.
- [x] Compare outputs/request counts and simulated slow-response duration with serial/category-only scheduling; no live speed claim without live evidence.
- [x] Update README, verification, version and pinned launcher.
- Delivery gate: verify hosted source matches, push to the existing dedicated branch/PR and monitor checks on the final head. Record the outcome in the PR; do not merge.

## Task 4 — viewer's current-day resources (added before publication)
Files: scripts/combined-records.js personal parser/reader and mount; tests/today.test.cjs and tests/today-ui.test.cjs.
- [x] Parse the native personal-today paragraph preceding the ranking table and selected resource/village category, plus server date/time. Reject unsupported/login/missing values; explicit zero is valid.
- [x] Sum only the two resource values, with safe integer checks, and show village count separately. Require all three components from the same server day; never use historical ranking rows or the world cache as today's values.
- [x] Add a compact viewer-only table between pagination and historical rows, independent of filters/view, with as-of stamp and a manual today refresh.
- [x] Read three fresh source pages on native-page launch; derive today's values from first source responses during full loading. With world village counts off, read only the missing personal village page after the main pool drains, keeping its failure separate from the complete world ranking. Do not persist or poll personal values.
- [x] Serialize personal-only jobs with full loading, preserving the per-panel 300 ms pace across jobs and the global three-request cap. Cancellation/close must stop requests and ignore late callbacks.
- [x] Validate parse failures, server-midnight mismatch, cache independence, table placement, refresh/cancel lifecycle, pacing and full-run request reuse before final review.
