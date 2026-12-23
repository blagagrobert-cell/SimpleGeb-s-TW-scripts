# Today comparisons and parsing fix

**Goal:** Publish own-record percentages, correct current-day parsing around personal-best notices, and faster paced Today reads, without browser access.

**Baseline:** 2105086584a01c51f5e91f60021cacafb87f62b0 on the existing dedicated codex/combined-records branch/PR.

## Constraints
- Keep at least 300 ms between actual request starts, at most three active response bodies, and serialized personal/full jobs.
- Preserve complete world-ranking validation and cache behavior; current-day data remains ephemeral.
- Compare with the viewer's complete historical snapshot only, including the resource total and village record. Permit percentages above 100%; unavailable/zero denominators have no fabricated percentage.
- No browser use. Test the confirmed missing-score error with offline personal-best notice fixtures. Do not select historic rows, ambiguous values, malformed current scores or unrelated numeric notices.
- Errors and comparison explanations must be readable without hover help.

## Tasks
- [x] Add own-record percentages and clickable Comparison info; test own-vs-leader, cached/preview/refresh, zero/missing and village-mode cases.
- [x] Overlap the three personal reads through the unchanged start gate; test bodies, order, original failures, cancellation, timeout and missing-component reuse.
- [x] Fix bounded score extraction for inline/adjacent record notices and reject malformed/ambiguous score regions; reproduce before/after failures offline.
- [x] Expose personal loading errors as text; verify the historical ranking still completes when personal reading fails.
- [x] Independently review final parser, comparisons and reader integration, then run scoped checks.
- [x] Update documentation/version.
- Delivery gate: publish the immutable launcher, verify CDN bytes and monitor final-head PR/push checks. Record the outcome in the PR; do not merge.
