# Parallel categories and optional village records

User request: village counts must remain enabled by default, with an option to disable; load independent source categories in parallel.

## Loader contract
loadRankings options add includeVillages=true and concurrency=3 (maximum3, bounded by active sources). Each category still traverses pages sequentially and retains its own validation/cache. A global serialized request-start gate enforces at least300ms between actual fetch invocations across every category, not per worker. Maximum simultaneous requests is3 with villages enabled or2 when disabled. Concurrency1 remains supported for deterministic legacy pacing tests.

Discovery and collection use bounded parallel category phases; preserve original source result ordering regardless of completion order. Any fatal error aborts sibling in-flight/queued work and drains promises before rejecting with the original error. User cancellation/timeouts/limits remain enforced. No bursty batch fetching or retry bypass.

With includeVillages=false, never request loot_vil. Resolve complete resource rows with villages0/date— as internal placeholders; UI/cache metadata must identify villages not loaded and never display those placeholders as real zeroes. Preview snapshots include includeVillages and completedSources metadata. All category progress is exposed so UI can show simultaneous counts.

## Cache contract
createRankingCache.read(base, {includeVillages=true}) and write(...,{complete:true,includeVillages=true,signal}). Full snapshots retain the existing origin key; resource-only snapshots use a separate origin+mode key. Snapshot metadata stores includeVillages; legacy snapshots without that field count as full. Validate expected mode, never overwrite a full snapshot with resource-only values, and preserve atomic cancellation/validation. read returns includeVillages alongside rows/loadedAt.

## UI contract
Add Load village counts checkbox, on by default, disabled during a load. Selection controls next Load/Refresh and the cache mode to read without network. Preserve existing displayed data while checking the selected-mode cache; label snapshot inclusion independently from requested mode. On startup prefer full cache; if absent a resource-only cache may be shown with its mode clearly identified while default selection stays on for fresh Refresh.

Every model has includeVillages metadata. Excluded counts show Not loaded in individual/tribe views, not0 or pending forever. A resource-only result is a complete resource ranking, can have final ranks/percentages and caches separately. Search/view choices remain local and stable. Progress shows per-category simultaneous counters and aggregate total, with elapsed time and cache/preview honesty unchanged.

## Selected tribe filter
The top toolbar places Show just tribe members plus its tribe dropdown directly after View. Default selection is the viewer's own tribe, checkbox remains off initially. Any loaded tribe can be selected, including when the viewer has no tribe. Both controls hide in the tribe ranking view and preserve state when returning. Filtering remains local and retains world ranks/maxima.

## Validation
- [x] Global spacing and max concurrency, independent category progress, result equivalence, abort/drain on one failure, no queued starts after cancel.
- [x] No villages requests when disabled, default enabled, preview/final semantics and correct source totals.
- [x] Separate cache modes, legacy compatibility, atomic cancellation and mismatch validation.
- [x] Checkbox/default/disabled state, visible inclusion metadata, Not loaded instead of zero, cache mode races and retained UI state.
- [x] Independent reviews and scoped checks (111 tests).
- Delivery requires the pinned CDN artifact and current-head CI to be verified before handoff; report any external blocker.

Parallelism reduces network-latency waiting; it does not promise a threefold speedup or remove the shared request-spacing floor. Faster server traffic remains a Script Library review concern, not an assertion of approval.
