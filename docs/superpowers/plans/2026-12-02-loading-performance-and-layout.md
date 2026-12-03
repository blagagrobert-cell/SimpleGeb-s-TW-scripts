# Loading efficiency, elapsed time and control layout

## User scope
Reduce avoidable loading time for a 402-page world; show elapsed and final loading duration. Place pagination above the table, below the view selector for players and below the explanatory/exclusion text for tribes. Put loading actions and view selection on a shared row with appropriate spacing and narrow-screen wrapping.

## Design
Retain the complete dataset and a single in-flight request. Replace the additive 300ms pause after response/parsing with at least 300ms between actual request starts. Network and parsing time count toward that interval; cache hits do not wait or change the last-start timestamp. Use monotonic time and preserve cancellation, timeout, validation and request limits. No unverified server page-size parameters, optional missing village values or persistent snapshot cache are introduced.

A live monotonic timer starts at Load and covers count discovery, collection, parsing and initial rendering. It updates independently of page progress, freezes on success or stop, and clears on success/error/cancel/Close/retry. Completion shows the total duration; error text retains its existing diagnostic context.

Actions and the view selector share a flex toolbar with spacing and wrapping. The selector is disabled until results exist. Pagination appears once above the table. Tribe explanatory paragraphs and unaffiliated count precede pagination. Local navigation and view switching retain all existing behavior and make no requests.

Villages plundered moves into its own column after the plundered resource value. In individual rows, Resource date refers to the resource record, while the independent village-record date stays in the village cell tooltip. Tribe rows add the separate village-count column without introducing a shared date.

## Verification
- [x] Deterministic loader tests count request/parsing time toward pacing, retain minimum spacing/concurrency1, handle cached pages and cancellation during waits.
- [x] UI tests verify live/final/stopped timer behavior and interval cleanup.
- [x] DOM ordering tests cover both views, toolbar grouping and wrapping.
- [x] Independent review and scoped tests, updated pinned launcher, CDN verification and personal PR head CI.

## Performance limits
With 402 actual requests and a 300ms minimum interval, request starts alone span roughly120 seconds. Actual total depends on network/parsing and discovery. This change removes extra idle time; it does not claim fewer source pages or a measured live speedup. Example models must be labeled as assumptions, not benchmarks from the game.
