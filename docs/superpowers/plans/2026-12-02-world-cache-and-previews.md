# World snapshots, refresh and early previews

## User goal
Avoid reloading hundreds of pages on every visit; show when data was last loaded and provide Refresh. Allow useful early display while the remaining source pages load in the current page.

## Persistence contract
Use browser IndexedDB for complete snapshots, keyed and validated by current origin/world. No cloud storage, GitHub data uploads or auth/session data. Serialize only public ranking IDs, names, allowlisted cosmetic classes, tribe IDs/names, resource/village values and independent record dates. Never persist game hrefs, village/sitter URLs, credentials or runtime game_data. Rebuild safe profile links from the current URL on restoration. Validate schema, origin, timestamp, unique IDs, all numbers and totals. Cache failures must not hide valid freshly loaded results.

Snapshots have no automatic refresh/expiry: clearly show Cached snapshot and last-loaded timestamp until the user asks for fresh data. Only a complete successful load can replace the prior snapshot, in an atomic transaction. A failed/cancelled refresh retains the good cached view and snapshot. Storage unavailable, quota failures, corruption and version mismatch are handled visibly without blocking manual loading.

## UI contract
Restore a complete cached table immediately without ranking requests. Offer Refresh for fresh values; retain cached data visibly while refreshing and replace it atomically on success. Preserve view and page-size choices when updating results, clamp page if needed. Prevent a late async cache read from overriding a user-started load or a closed panel. Keep existing timers, cancellation, native styles, top controls and jump navigation.

For an uncached first load, show a provisional preview after the first page of all three categories is available, before finishing count discovery. Continue loading in the same page. Refreshing an existing good snapshot keeps the good view instead of replacing it with a provisional preview.

## Loader preview interface
loadRankings accepts optional onPreview(snapshot). When present, seed each category's first page before discovery and reuse those pages in normal traversal. Callback shape: {rows, complete:false, completedSources:{scavenge,loot_res,loot_vil}, loadedPages, totalPages}. Each row retains numeric known-part totals for ordering and adds pending:{scavenge,loot,villages,total}. Missing components are pending until that source is complete; known zero values remain distinguishable. Preview union includes players from the two resource categories only. Never invoke this callback as a completed/cachable result; definitive complete rows remain the resolved loadRankings return value.

Throttle previews after the first seed: at most about once per second and every10 collected pages, plus category-completion transitions. Preserve all validation, bounds, pacing, cache reuse, timeout and cancellation. Legacy callers without onPreview keep their loading behavior.

## Preview presentation
Show a prominent incomplete-preview message. No definitive world ranks or leader percentages. Use an em dash for ranks, pending markers for unknown source values/dates, and a lower-bound marker for incomplete totals. Tribe sums and listed-player counts are provisional while source data is incomplete. Keep navigation/view selection usable and stable; don't silently jump pages on updates. Preview-only data is never saved as a complete world snapshot. A stopped preview remains visibly incomplete.

## Component interfaces
Cache helpers will expose createRankingCache(window), returning async read(baseURL), write(baseURL,rows,loadedAt,{complete:true}), plus close if needed. read returns null for no/invalid snapshot or {rows,loadedAt}; storage errors reject so UI can display a nonfatal cache notice. Use a schema-versioned internal object store and atomic transaction completion. Helpers are embedded in the standalone script, with fake-indexeddb as a dev-only test dependency if needed.

## Verification
- [x] Cache: isolation, corruption/schema, safe link rebuilding, no credentials, complete-only writes, atomic replacement/quota failure.
- [x] Loader: first-page preview before count discovery, pending flags, real zeroes, throttling, no extra requests, cancellation/errors and final equivalence.
- [x] UI: automatic zero-request cache restore, Refresh/background retention, failed refresh preservation, first-load preview honesty, no late hydration race, timers and existing controls.
- [x] Independent review, scoped checks and updated launcher verified.
- [ ] Current-head CI is blocked: GitHub reports a major Actions/Webhooks outage and has not created workflow runs.
