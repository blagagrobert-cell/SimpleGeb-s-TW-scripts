# Concurrent request comparison

**Goal:** Apply the user's subsequent requests to try six, then 18 concurrent requests and compare against three, retaining the 100 ms interval trial.

**Baseline:** Request interval release source 1ff7ecdeb3b1577e0e29c56a9fa11cb69f06bdec. Validation passed, but the CDN byte-verification job failed. Final publication must verify the latest source rather than assume the earlier purge succeeded.

## Constraints
- Default the panel to 18 maximum ranking requests, with six and three available for comparison. Retain the 100/300 ms interval selector. Capture and lock both settings per job.
- Raise the ranking helper's ceiling to 18 while retaining its default of three. Bound each category to a six-page window including the current page, also limited by the global cap, so three categories can exercise 18 slots. Preserve ordered native traversal, cache, error/cancellation and completeness behavior.
- Today still has only three independent source reads. A higher ranking cap must not add personal requests.
- Benchmark equal 405-request rankings at all three caps and both intervals, holding slots through response bodies. Include 2.4-second latency to exercise 18 slots. Assert equal complete outputs, unchanged request counts, selected spacing and concurrency, and no work remaining at settlement.
- Diagnose CDN delivery using public CLI/HTTP evidence. Preserve the saved automatic launcher URL and final byte verification. No browser or account login.
- Neither cap nor interval is claimed to be an InnoGames-approved numeric limit.

## Work
- Runtime selector, bounded pool and narrow lifecycle/order tests: implementation subagent.
- Actual-loader scheduling comparison: benchmark subagent.
- CDN diagnosis and scoped delivery repair: independent subagent.
- Parent integrates documentation/version, obtains final independent review, runs relevant checks, pushes the existing PR and monitors final-head validation and CDN delivery. No merge.
