# Verification evidence — 2026-12-02

## Scope
Offline verification only. No script was run in a live Tribal Wars session and no game login was attempted.

## Saved-page compatibility
Parsed both user-supplied World 159 HTML snapshots locally with jsdom (scripts disabled). The scavenging snapshot yielded 25 records and next offset 25. The plundering snapshot yielded 25 records and next offset 25. Raw snapshots are outside the repository and have not been committed. Synthetic fixtures preserve the table structure without account data.

## Automated checks
The Node test suite exercises locale integer parsing, ID joins, competition ties, complete pagination, missing records, repeated pages, cancellation, safe DOM output, response category validation and current-world URL construction. JavaScript syntax is checked separately. Final counts and CI status are recorded in the pull request.

## Independent review
An independent reviewer identified missing response-category validation, which could double-count a fallback category. This was fixed by requiring the requested category to be available and selected in every response, with a regression test. Pagination gaps also reject instead of skipping records. All 12 offline tests and the syntax check passed after these changes. No other concrete cancellation, safe DOM or UI rerun issue was identified in the initial review.

## Limits
Saved pages prove the supplied layout only. Other markets are covered by URL portability tests, not live layout certification. Complete traversal assumes native offset-link navigation. Records can update during loading and the game can change its markup. Approval and permitted live-test procedure remain with the Tribal Wars team.

## Delivery
PR #1 targets development. GitHub Actions validation passed on the implementation head ad2fe2c. A final documentation-only commit records completion; its checks are monitored before handoff. The final independent review found no remaining blockers.
## Version 0.2.0 navigation and identity update
Native snapshot CSS confirms `tr.lit > .lit-item` for the viewing player and `tr.lit2 > .lit-item` for same-tribe members. The renderer uses current game identity and those classes; cosmetic player-link classes are allowlisted instead of copying HTML.

All 17 tests pass, including native identity styles, absent tribe identity, total-first column order, 25-row default, page-size changes, page jumps and invalid input, no extra navigation requests, global percentages across output pages, ties and all-zero columns. Syntax and whitespace checks pass. An independent reviewer found no actionable blockers. No live game requests were made.

The README launcher is pinned to source commit de3ff34e16f8fe988333caeb69d1dd0c347a2f6d. Previously installed pinned launchers continue to run their old version until replaced.
## Version 0.3.0 plunder details and source progress
All 27 offline tests, syntax and whitespace checks pass. An independent reviewer found no remaining actionable blockers after the final category-before-layout validation fix. Cases cover empty/clamped/ignored-offset discovery, cached pages, unsupported-layout unknown fallback, fatal category/request errors, cancellation, global plunder percentages, village-only exclusions, village record dates and accessible output. UI tests poll readiness instead of assuming fixed network timings.

Private parsing of the new villages-plundered snapshot yielded 25 rows and next offset50 from source offset25. Both earlier snapshots still parse as 25 rows with next offset25. No raw HTML was committed and no live game requests were made.

Source commit30564f2b7c3c00507b8dd4f394a8fd3ec1080e44 is pinned in the updated README launcher. Source totals are established from verifiable ordinal/navigation evidence; unsupported count discovery remains explicitly unknown while native collection continues. Count discovery is bounded to30 probes/category and shares all request controls. The conservative total request limit is30,090 across three categories.
## Version 0.3.1 pagination discovery hotfix
The live screenshot reports a pagination gap, but does not identify its source response. All supplied snapshots were already valid; the exact live cause remains unconfirmed. A regression reproduces the same exception when an empty out-of-range count probe retains a forward navigation link.

Only optional probe pagination gaps now fall back to unknown totals. Ordinary collection gaps remain fatal, with category, phase, requested/returned offsets, row count and next offset in the panel message. No account tokens or full HTML are logged. Category, challenge, HTTP, cancellation and invalid-row failures remain outside the fallback. No broad navigation changes were made.

All 29 tests, syntax and whitespace checks pass; independent review found no blockers. The README launcher pins source c761065ca09f05982b76ff5b865e30831cddf09c. Live resolution needs a user retry; if it persists, the new diagnostic message will identify the category and position to inspect.
## External launcher and personal repository
The earlier fetch/eval launcher can be rejected by Content Security Policy. The repository was also private when checked, so anonymous hosted-source requests returned 404. At the user's explicit request it was made public, and the work is migrating to blagagrobert-cell/SimpleGeb-s-TW-scripts as its personal project home.

The README now loads a pinned external script through jsDelivr without eval. Two VM tests (string code generation disabled) verify the fixed URL, script insertion, load/error cleanup and explanatory error handling. These prove launcher behavior, not acceptance by a live game's CSP. Browser security settings are not changed.

The pinned commit 2b110b75df352254ac9774af1aac17d9019f92e3 contains the v0.3.1 pagination hotfix; it is retained in the migrated history. All original branches and Git history are copied without force-overwriting refs. A personal-repo PR replaces the organization-repo PR for ongoing work.
## Version 0.4.0 verified totals, views and native controls
Source-count regressions now cover localized ordinal ranks and mechanically retained next links on full, short and empty terminal pages. The 1,050-player fixture establishes 42 source pages before collection. Empty boundary probes do not inflate loaded totals. Short occupied pages followed by more records fail rather than skip entries. Unsupported discovery displays safe category/reason/offset information, including when a different category makes the overall total unknown. The first-short-page/unproven-stride layout remains safely unsupported.

The individual and tribe views use the same loaded dataset, without new requests. Tribe values sum included members' personal records, not a shared-day tribe record; unaffiliated players are excluded and full roster size is not claimed. Aggregate dates are omitted, percentages use each view's global leaders, and player/tribe jumps use actual sorted indexes so ties and page-size choices work correctly.

All buttons use the native btn class. The saved game stylesheet confirms its brown gradient and gray disabled selectors. This is native CSS evidence, not live rendering certification.

All 45 tests, syntax and whitespace checks pass. Two independent reviews found no blocking findings in the count and UI changes. All three original snapshots still parse privately. The launcher pins source c0bc86bb38a99bfff531cffd4c70547ed1ee6d58. Live acceptance of the updated count discovery still needs a user retry.
## Version 0.4.1 confirmed native clamp fix
The newly supplied actual response reproduces the exact failure: a request at offset 3200 is clamped to records 2426–2437 (actual offset 2425), but current-page fragment links elsewhere in the document retain offset 3200. The parser previously scanned those unrelated anchors and invented a next page.

Pagination is now limited to the native adjacent navigation table. Missing or form-containing navigation fails explicitly; current-page action fragments are ignored and legitimate different-offset links with fragments remain valid. The actual saved response now parses as 12 records, offset 2425, next null. A complete loader fixture establishes 2437 records and 98 source pages. Raw account HTML remains outside the repository; the public fixture has invented identities.

All 51 tests, syntax and whitespace checks pass. An independent reviewer found no actionable findings and separately verified the six new regressions. Source c912e6b293b97569a69c64d0780859d507830d8a is pinned in the launcher. Our controls now have names and the page-jump form/input disable autocomplete.

The separate generic layout failure screenshot has no matching response yet. Fatal layout messages now identify the category and requested offset; no claim is made that an unrelated session, rate-limit or layout response is resolved. No CSP settings were changed and the external launcher still contains no eval.
## Version 0.5.0 pacing, duration and layout
The user reported a complete 402-page load. The previous loader inserted an additional 300ms after the previous response and parse. It now enforces at least 300ms between actual request starts, counting prior network/parsing work toward that interval while retaining concurrency1. Cache hits do not wait or reset the start clock, and early timer wakeups recheck the remainder. The number of source requests and completeness guarantees are unchanged.

Deterministic tests demonstrate starts at0/300/600ms with100ms or200ms fetch/parse work, and0/500/1000ms with500ms work. These are simulated pacing tests, not live speed benchmarks. A 402-request cold load still has roughly a two-minute start-spacing floor.

Elapsed time uses performance.now, updates during pending requests, includes discovery/collection/parsing/initial render, and reports total or stopped duration. Timer cleanup is verified for completion, cancellation, failure, close and retry. The actions/view toolbar wraps with spacing; pagination appears above the table and below tribe explanatory text. Village counts have a separate column, retaining their independent date tooltip, while Resource date explicitly labels the plundered resource record date.

All 63 tests, syntax and whitespace checks pass. An independent reviewer found no actionable findings and separately verified the performance/layout tests. Source a2c27e98c2900335101c2d7d5257c7ea093d1461 is pinned in the launcher. No live performance measurement or script approval is claimed.
## Version 0.7.0 world snapshots, previews and local search
Complete world snapshots use IndexedDB with explicit schema/origin/timestamp and row validation. Only allowlisted public ranking fields persist; hrefs, village/sitter URLs and game/session state do not. Restored links are rebuilt for the current context. Writes resolve after atomic commit, accept cancellation signals and preserve the prior snapshot on quota/abort failures. Sparse/duplicate/corrupt rows are rejected. fake-indexeddb is a dev-only dependency.

Cache restoration makes no ranking requests. Refresh retains the prior complete model while loading/writing, and only successful complete data replaces it. Epoch guards prevent late cache reads or closed-run previews overwriting newer results. Storage failure leaves fresh results usable with an explicit unsaved notice. Relative record dates refer to snapshot time. Real IndexedDB UI round-trip tests verify persistence wiring.

Uncached loads seed one page per category before count discovery, reuse those pages and emit throttled provisional snapshots with pending-source flags. No final ranks/percentages are shown, unknown components are not assumed zero, and incomplete totals/tribe sums are lower bounds. No preview is saved as a complete snapshot. The final rows and request count match normal loading. Native CSS-safe action visibility avoids showing both Load and Refresh.

Search and the own-tribe checkbox filter only displayed entries. Full cached datasets and global ranks/maxima remain unchanged. Applied queries and drafts are separate per view; preview updates preserve draft text/caret and local navigation uses filtered indexes.

All 92 tests, syntax and whitespace checks pass. Separate reviewers found no blockers in persistence, preview contracts, UI lifecycle and search. Source fd4c259455e723cd1339ee0666e0e7b791e75764 is pinned in the launcher. No live-game cache/performance execution or Script Library approval is claimed.

## CI service blocker for v0.7.0
All 92 tests passed locally, but GitHub did not create Actions runs for the feature push or a subsequent validation-trigger push. The repository workflow is active and Actions enabled. GitHub Status reports Actions major_outage and the incident Incident with Webhooks and Actions: https://stspg.io/1vhl5mtky7g3 . Current-head CI remains unverified due to this external blocker; no merge was performed. The public CDN artifact was verified byte-for-byte against the tested script.
## Version 0.8.0 parallel sources and selected tribe controls
Village records default on; turning them off excludes every loot_vil request and produces a complete resource ranking with village cells labeled Not loaded. Full and resource-only snapshots have separate keys and validated mode metadata. Existing full snapshots without mode metadata remain compatible. The checkbox selection controls a captured run; model metadata describes displayed data independently.

Up to three source workers run category discovery/collection phases concurrently, each traversing its own pages sequentially. A single global gate invokes actual fetches at least 300ms apart. Failure/cancellation aborts and drains in-flight and queued siblings while preserving the original error. Focused tests cover ordered results despite out-of-order completion, global spacing, max concurrency, queued cancellation and deterministic request-timeout cleanup. Concurrency1 remains a supported serial fallback for scoped timing tests.

The selected-tribe checkbox/dropdown are directly after View, default to the current tribe with filtering off, and hide in Per tribe while retaining state. Other tribes can be selected, including by unaffiliated players. Search, ranks and global maxima remain local and unchanged.

All 111 tests, syntax and whitespace checks pass. An independent reviewer verified loader, cache-mode and UI components with no actionable findings. Source 4951b9b7c0e014e8f92e57b298a7642cfb02fc2c is pinned in the launcher. GitHub Status now reports Actions operational; current-head CI is checked during delivery. No live performance multiplier or game-team approval is claimed.

## Version 0.8.1 navigation and ranked tribe options
Launching from another game screen redirects to the current world's In a day ranking before panel creation, cache access or ranking requests. Village and sitter context are preserved; unrelated screen parameters are removed. A second quickbar click opens the panel after the full navigation. Existing In a day category/pagination is retained, and non-game URLs are not redirected. Saved native game navigation has no verified resume hook; no automatic continuation is claimed.

The tribe dropdown places the viewer's tribe first among tribe options, then retains aggregateTribes combined-total order and global competition-rank labels, including ties. Preview options omit numerical ranks until complete. Missing own/selected tribe placeholders and all existing filter state remain intact.

Scoped navigation, tribe selector and search checks pass (15 tests), as do the pinned-launcher checks (2 tests), syntax and whitespace checks. Independent redirect review found no actionable issues. The launcher pins source 013533f01779d33b8972c1ee51fbb795b0193941. Current-head CI and public CDN delivery are checked after push; no live-game execution is claimed.

## Version 0.8.2 performance investigation and timings
Compared loader request paths and measured synthetic joins/UI in native Chromium, with a separate representative saved-page parser benchmark. No extra v0.7 requests or pacing delay were found; cached Refresh already omits previews. Default-size preview/parse/cache overhead did not reproduce the reported minute-scale slowdown. Evidence and limits are recorded in performance-investigation.md. The live cause remains unverified.

Reused numeric-ID collation, percentage formatting and per-snapshot date text reduce repeated processing while preserving order, ties, locale rounding and tooltip semantics. Native repeated measurements show modest large-page navigation gains and faster join CPU; no live network speedup is claimed.

An optional loader observer reports request count, aggregate response/body time, parsing, merging, previews, maximum response concurrency and elapsed time after success/failure/cancellation. Observer failures cannot mask the result or original error. The panel's collapsed Loading details adds UI and cache-save times, resets per run, ignores stale/closed callbacks and persists no diagnostics. Overlapping timings are explicitly non-additive.

Eleven new scoped formatting/loader/UI checks pass, as do the affected parallel, preview and cache UI checks, syntax and whitespace checks. Independent review found no actionable issues. The README launcher pins source d8b5acef41f3356ce43c6b7c62123578477014e2; current-head CI and CDN delivery are verified during publication.

## Version 0.8.3 compact summary
Shortened the record description and combined cached-player count, load time and village mode into a single paragraph with inline text and compact margins. Date/storage caveats remain in tooltips; unsaved, pending-mode, refreshing and incomplete-data warnings remain visible. Fresh completion retains elapsed duration without repeating the timestamp.

Removed the Loading details panel and its loader/UI timing instrumentation at the user's request. The basic elapsed/final timer, source progress, caching and formatter optimizations remain. Obsolete diagnostics-only tests and usage instructions were removed. Thirty-one scoped existing checks pass for cache display, preview state, timer behavior, parallel loading and formatting, with syntax/whitespace checks also passing. The README launcher pins final source 8e8705db1e93a0496d0f7fdf4157372cfa0aa9a3; current-head CI and CDN delivery are verified during publication.

## Version 0.9.0 shared page pool and personal current-day values
All selected sources share at most three fetch/body slots and the existing minimum 300 ms between actual starts. Verified page counts/size permit a three-page inclusive lookahead window with pending-request deduplication. Each category collects after its own discovery. Responses are consumed through the native chain in order; unknown pagination stays sequential, discovered counts do not truncate traversal, and newly positive links into old empty boundaries are checked again. Failure/cancellation/timeout drains all queued and active work before settlement. Optional first-page observers reuse parsed documents without changing ranking rows or cache payloads.

The synthetic event-clock benchmark in tools/benchmark-loading.cjs checks equal output hashes, counts, pace and concurrency against v0.8.3. The 405-request case changes from 220.2 to 203.1 simulated seconds with 1.5-second responses; 120 ms responses remain at 121.32 seconds. These are scheduling proofs, not live speed promises. Native tribe options retain their DOM nodes across local navigation/filtering while new ranking data refreshes names/ranks.

A small viewer-only current-day table appears between pagination and historical rows, including in tribe view. Native My score today paragraphs provide scavenged, plundered resource and villages-plundered values. Resource total excludes villages. Three same-server-day components, explicit zeroes, safe integers and valid calendar/time fields are required. The parser was checked against all supplied native source categories without publishing private HTML. A synthetic native-browser preview verified the five-column layout.

Startup/personal Refresh uses three fresh paced reads; full world loads reuse first-page documents. Resource-only world loads read only the missing personal village page after the main pool drains, with independent error handling. Per-panel actual-start tracking and serialized job controllers preserve pace/limits across operations. Current-day values are never stored in world snapshots; midnight mismatches or unsupported fields are unavailable rather than fabricated. Cancel/close/late callbacks are guarded, and private supplement failures do not discard valid world rankings.

Scoped pool, parser, cache/timer, selector and personal-row checks pass, including 21 current-day cases. Independent pool, dropdown and final personal integration reviews found no actionable issues. The launcher pins source 4f02d4600c7037406b13af30deb97826bcfde518; hosted delivery and current-head CI are verified during publication. Native saved-page checks and browser layout checks are offline evidence; no live performance or Script Library approval is claimed.

## Version 0.9.1 Today notice layouts, own-record percentages and parallel reads
The previous parser assumed the personal score occupied one bare paragraph immediately before the ranking table. Personal-best notices can add inline markup or a separate paragraph. New offline fixtures reproduce the missing-score failure, and a bounded local paragraph scan supports both layouts. It stops at section/category boundaries and rejects ambiguous or malformed labeled values instead of reading historical rows or unrelated numeric notices. A reviewer found a malformed-score fallback during development; the fix and regression were independently verified. Existing private saved native pages still parse without publishing their content. Current raw live HTML was not captured; this release was completed without browser access and does not claim live execution proof.

Today values now compare with the current viewer's complete historical snapshot for all four metrics. The combined denominator remains the sum of the viewer's two personal resource records. Above-100 comparisons are permitted; previews, missing players, zero records and unloaded village records provide no invented percentage. Cache/final-model installation updates comparisons without rereading today values. Clickable Comparison info exposes snapshot time, denominators and unavailable reasons; personal read errors are visible text rather than hover-only help.

The three independent personal reads overlap through their unchanged 300 ms start gate, with at most three active response bodies. Failures, parse errors, cancellation and timeouts abort/drain siblings before settlement; failed HTTP requests also abort their own unread body. Initial-value reuse, job serialization and the complete world-ranking path remain intact. Actual-reader event-clock benchmarks show 4.5 to 2.1 simulated seconds at 1.5-second response delay, equal values and three requests; fast responses are unchanged. Reproduction is in tools/benchmark-today.cjs and performance-investigation.md.

Thirty-one scoped layout, percentage, concurrency and personal UI checks passed together, plus existing helper checks and syntax/whitespace checks. Independent final review found no remaining actionable issues. The launcher pins source 5e7aaedeca9cbf5428087f98e3658bf5d3f7a247; CDN delivery and final-head CI are verified during publication.

## Automatic quickbar delivery
The default launcher follows the existing distribution branch, with runtime branch-name encoding so percent-decoded bookmarks still produce the correct URL. A timestamp avoids reusing the browser's cached script URL; it is not presented as a CDN purge. The optional fixed v0.9.1 launcher remains separate. Closing/relaunching or reloading is required to replace an already-open panel's code; ongoing collections are not hot-replaced.

The push-only refresh-cdn job runs after validation on codex/combined-records, calls the public jsDelivr purge endpoint and verifies served bytes against its checked-out script with bounded retries. The encoded moving URL returned JavaScript matching the source; a direct purge check returned finished with both CDN providers successful. Runtime script bytes and game request behavior are unchanged. Channel-preservation guidance is recorded in AGENTS.md.

Seven focused VM launcher checks pass with string code generation disabled, including both launchers, cache timestamps, percent-decoding, cleanup and error handling. actionlint and whitespace checks pass; independent review found no actionable issues. Final-head validation and the actual CDN refresh job are monitored during publication.

## Version 0.9.2 request interval comparison

Added an in-game 100 ms trial/300 ms previous interval selector, initially set to 100 ms as requested. Each operation captures and locks its selection. Full ranking loading, personal reads, missing-village supplementation and cross-job handoffs use the captured value. The hard maximum of three fetch/body slots, helper API defaults of 300 ms, ordered complete traversal, cache schema and automatic quickbar URL remain unchanged. Changing the selector makes no network requests or cache changes. The completion line includes the interval used.

Thirty-five scoped interval, personal UI, loading-option and performance checks passed together. New interval tests cover both timings, actual personal starts and cross-job gaps, captured settings, cancellation/error recovery, reverse handoff and private village supplementation. Syntax and whitespace checks pass. An independent reviewer found no actionable issues in the runtime, tests or benchmark.

The actual-loader event-clock benchmark runs four response-body delays at both intervals for a 405-request complete ranking and a three-read personal workload. All eight paired scenarios assert identical output hashes and request counts, no duplicate requests, selected minimum start spacing, maximum three active bodies and no work remaining at settlement. Results and reproduction are in performance-investigation.md. This is offline proof; neither a live speed result nor game-team approval is claimed. Final-head CI and moving-channel byte verification are monitored during publication; the PR is not merged.

## Version 0.9.3 concurrent request trial

The user's subsequent requests increased the trial cap to six, then 18. The panel initially selects 18 and retains six/three comparisons. Ranking helper defaults remain three requests and 300 ms; the hard concurrency ceiling is now 18. Both selectors lock during loading, full jobs capture their chosen cap and interval, and completion records both. Today still has only three source reads. Verified per-category lookahead uses a bounded six-page window including the current page, further limited by the global cap; unknown pagination remains sequential and native links still govern ordered traversal.

The actual-loader event-clock comparison covers 30 complete ranking runs (three caps, two intervals, five response delays) and ten personal runs. All ranking outputs have equal hashes and exactly 405 requests, with no duplicates, selected minimum start spacing, full-body slot limits and zero active work at settlement. The 100 ms/2.4-second case exercises all 18 slots. With 1.5-second bodies at 100 ms, caps six/18 take 109.7/57.3 simulated seconds. This is offline proof rather than live performance or approval evidence.

Forty-eight scoped concurrency, interval, shared-pool, parallel, loading-option and personal UI checks passed. New coverage holds 18 bodies open, clamps a caller requesting 999 to 18, compares complete output against serial traversal, verifies the lone-source six-page bound, and drains all work after cancellation or source failure. Selector tests check 18/6/3 capture and locking. Parent verification reran the 17 concurrency/interval/loading-option cases; syntax and whitespace checks passed. Independent review of the final 18-slot runtime and benchmark found no actionable issues.

Delivery investigation found that jsDelivr still served the old v0.9.1 bytes at the exact encoded automatic-launcher URL despite successful purge responses. GitHub served the new source correctly. Repeated encoded purge checks did not refresh the cached branch. The [jsDelivr maintainer confirms branch purging is unsupported/unreliable](https://github.com/jsdelivr/jsdelivr/issues/18491#issuecomment-1546728124). The existing byte-verification failure is preserved as an external publication blocker; it is not bypassed by accepting a purge response or checking a different URL. The automatic launcher URL remains unchanged, and an immutable fallback can be verified separately for immediate testing. No browser or account login was used.

The optional fixed launcher now targets v0.9.3 source commit 5bd79b279a9587bdc46b4d2ab814a8a3da88da8d, while the default moving URL remains unchanged. Seven focused VM launcher checks passed with string code generation disabled, including target URLs, percent decoding, cleanup and error handling. Immutable CDN bytes and final-head CI are checked separately during publication; a fixed-source success does not count as a fresh moving channel.

## Version 0.9.4 stable automatic launcher

The saved automatic quickbar snippet and its URL are unchanged. Only that exact hosted entry activates a same-file bootstrap before initializing the bundled ranking runtime. It reads the fixed public GitHub release ref with a unique no-store request, validates the exact ref identity, commit type and 40-character SHA, then constructs an immutable jsDelivr script URL locally. It sends no API credentials or game/account context and omits referrers. Pins, direct-paste and CommonJS execution remain standalone. The ranking pool, interval, cache schema and game requests are unchanged.

Open panels are focused without lookup or replacement; concurrent clicks share a single pending launch. A bounded timeout covers lookup, response body and script loading. Failures are visible and never fall back to bundled stale runtime code. Stable V1 state on the window and injected element prevents a removed, timed-out script from executing late or displacing a newer attempt.

The trusted push-only publish-release job runs after tests with job-scoped Contents write permission. It checks the source head, verifies immutable CDN bytes against checkout, rechecks the head, and creates or advances the public release ref using non-forced updates before exact readback. Obsolete runs skip; failures and rejected fast-forwards never force a rollback. This replaces the unsupported branch purge with immutable-source and release-pointer proofs. An old cached bootstrap need not match current runtime bytes if it correctly routes the validated pointer.

Sixteen new VM tests reproduced the missing bootstrap before implementation and now pass with string code generation disabled. Thirteen publisher tests cover creation/update, immutable mismatch, stale runs, head changes, malformed/forbidden responses, non-forced rejection, readback mismatch and timeout/body cleanup. Together with the seven unchanged quickbar tests, all 36 focused checks pass. Existing cache and Today UI regressions also pass; source/tool syntax, actionlint and whitespace checks pass. Independent final review reran the 29 bootstrap/publisher cases and found no actionable issues. Real CI publication is checked before reporting the result.

Initial migration remains separate: an already-cached pre-bootstrap file cannot acquire new logic until the CDN refreshes it once. The existing saved URL is preserved, and final publication checks distinguish that frontdoor readiness from the newly verified immutable release. Public API CORS was checked; no browser, game-account request or live game CSP compatibility proof is claimed.

## Version 0.9.5 visible version and explicit Update

The panel heading shows the running version and an Update button with inline feedback. The button validates the fixed public release ref and reads package metadata at that immutable SHA. Equal versions report Already latest without injecting a script; an older published version never downgrades the running code. A newer release uses an explicit same-window handoff to replace only its matching idle panel. The replacement acknowledges successful initialization and shows Updated to v… in the new panel.

Ranking and Today operations disable updates, and pending updates block new loads. Old UI remains visible until replacement execution; failed initialization or loading restores it, while explicit Close never resurrects it. Bounded timeout/cancel state rejects late scripts. Metadata/code requests omit credentials and referrers; no polling or game request pacing changes were added. The existing automatic launcher and its stable bootstrap protocol remain unchanged.

Forty-three affected version, update, bootstrap, personal UI and loading-option checks passed. Parent verification reran the 25 version/update/bootstrap cases. Coverage includes already-latest, newer-version handoff with completed-mount acknowledgement, downgrade prevention, load locking, HTTP failure, immediate Close cancellation, late timed-out execution and partial initialization failure. Syntax and whitespace checks passed. CDN publication and final-head CI are checked separately; no browser or live game compatibility claim is made.

## Version 0.9.6 world preferences, recovery and hover details

Versioned localStorage preferences are scoped by origin and world and validated against accepted values. Page size, view, tribe filter/selection, village mode, interval and cap restore before initial cache hydration; search and page position do not persist. Invalid or unavailable storage retains defaults and usable controls. No game URLs, credentials or personal Today values are stored as settings. Four new tests cover restoration, cache mode, world/origin isolation, malformed data and unavailable storage.

Full ranking and Today loaders allow at most three attempts for transient TypeError failures, local timeouts and HTTP 429/502/503/504. Attempts retain the shared start gate and body slots. Backoff is one/two seconds, combined with respected numeric or HTTP-date Retry-After; waits above 60 seconds stop instead of retrying early. Server cooldowns gate new starts. Browser TypeErrors can also represent blocked requests; redirects are never followed. Detected authentication/CAPTCHA pages, unexpected response origins and parser failures stay fatal. Logical pending pages span retries, so observers and records are not duplicated; exhausted/cancelled runs drain and never publish partial complete snapshots.

Seventeen new recovery tests prove multipage equality, held-body concurrency, minimum spacing, timeout recovery, Retry-After, exhaustion and cancellation. Independent review reran these plus 25 parallel/pool/Today checks and found no actionable issues. Parent verification passed all 23 new settings/recovery/details cases. The actual-loader benchmark's 30 successful ranking runs and ten personal runs retained previous output hashes, request counts and timings; recovery adds no requests or waits on successful paths. Existing timeout tests now exhaust three attempts while preserving terminal failure/drain assertions. Syntax and whitespace checks pass.

Static inspection of the supplied saved native game bundle found that game tooltip initialization scans existing title attributes, while our later-added elements were not registered; the native tooltip path also skips mobile. This establishes missing registration, not a live diagnosis of browser-native title suppression. Panel-scoped guarded UI.updateToolTip registration now escapes HTML and refreshes changed dynamic titles. Two tests cover native integration, safe text and missing/failing API behavior. Native village-count disclosures expose record dates/context, and compact Record information exposes snapshot caveats without hover. Private game HTML/assets are not committed. No browser/login or live game compatibility claim is made; final-head CI and release publication are monitored separately.

## Version 0.9.7 previous snapshot comparison and additional trials

Cache writes atomically rotate the displaced valid complete snapshot into one sanitized previous snapshot for the same world/mode. Reads restore both; legacy current records remain supported and invalid previous history is ignored. Aborted or failed transactions retain both earlier snapshots. Only public record fields persist, without game URLs or nested history. Current and previous players join by ID; each tribe dataset is aggregated independently from its historical membership. Global competition ranks are recalculated for comparisons, including ties. Resource differences may be negative, and rank movement is previous minus current rank. New entries are explicit; missing baselines and previews never invent changes. Local filters/pages preserve global deltas. Cache write results supply the authoritative previous snapshot; a failed write may use an explicitly identified same-mode in-memory baseline.

Changes appear inside existing rank/total cells, with the comparison time and tribe-membership caveat. The user also requested opt-in caps 32/64 and intervals 50/25 ms. These are captured, locked and persisted like existing controls; defaults remain 18/100 and helper defaults 3/300. The hard ceiling is 64. Verified per-category windows retain their old bounds through cap18; larger caps use a bounded cap/source-count window. Unknown pagination remains sequential. Expanded-cap tests hold actual 32/64 bodies, clamp an oversized caller to64, compare complete results with serial traversal, verify spacing and drain all bodies on failure/cancel. No extra HTTP occurs when selecting/restoring options.

Parent verification passed 25 comparison/history/settings/interval checks. Independent review passed 52 distinct scoped checks spanning cache/history, comparison/UI, persisted options and legacy/expanded caps, with no actionable findings. Syntax and whitespace checks passed. No browser or actual game requests were used; these checks do not establish live speed or approval of experimental numeric settings. Final-head validation and immutable release publication are monitored separately.

## Version 0.9.8 descending controls and defaults

Request intervals now list 300/100/50/25 ms and caps list 64/32/18/6/3. First-use defaults are 50 ms and 32 requests; explicit selection assignment prevents the first descending option becoming the default. Valid remembered world preferences continue to take precedence. Helper API defaults and loader, retry, history and update protocols remain unchanged. Nineteen scoped interval/settings/loading-option checks passed, including order, restored preferences and actual handoff pacing; syntax and whitespace checks pass. Final-head CI and release publication are monitored separately.

## Version 0.9.9 clock normalization, stable loader and compact panel

The reported Today error originates at server clock validation. The parser rejected single-digit raw hours such as 0:08:43 even though they describe valid times; regression fixtures reproduce the exact error. It now normalizes valid H:mm:ss to HH:mm:ss while rejecting invalid hours, minutes, seconds, calendars and mixed server days. Unsupported-clock diagnostics expose only short numeric clock text or missing/empty indicators. All four supplied saved native pages still parse. Raw live HTML was not captured, so this is a confirmed format limitation and a plausible midnight explanation, not a claim that the user's raw response was observed. No local-clock or inline-script fallback was added.

The exact legacy automatic CDN URL still served pre-bootstrap v0.9.1 during diagnosis; fixed-version entries also intentionally reopen their immutable version. Panel Update changes the open UI, not saved quickbar configuration. A newly supported immutable bootstrap marked sg_latest=1 resolves the published release on every page, avoiding mutable-branch cache propagation. Its strict origin/repository/40-character SHA/path checks preserve unmarked fixed-runtime behavior and the legacy branch route. The injected release has no marker, preventing recursion. Tests route the same marked loader to two different releases on separate page contexts, retaining cancellation and late-script protections. Existing old entries require one install change to adopt this route; they cannot be rewritten by an in-page update.

Village hover text and cached status are shorter; fuller snapshot context remains clickable. Toolbar labels/spacing/widths are compact with full accessible names. Duplicate Today error hover text is removed. Only rank-movement indicators are green for gains and red for losses; current ranks, zero/New and resource deltas remain neutral, and arrows/accessible descriptions remain intact.

Parent verification passed 38 clock/bootstrap/update/details/comparison checks with syntax and whitespace validation. Copy-specific regressions also passed. Independent review passed 30 focused checks and found no actionable issues. Nine README launcher checks cover the marked immutable latest loader, preserved legacy entry and unmarked fixed version; all 26 launcher/bootstrap checks pass together with string code generation disabled. Immutable publication is checked before reporting the result. No browser, game-account request or live raw-clock verification was performed.

## Version 0.10.0 tooltip and text cleanup

Removed duplicate hover titles from the description, main status, snapshot summary, record dates, highlighted rows, village cells, Today values and Today timestamp. Only actionable disabled-control help remains; accessible names and own-player/tribe identity are retained. Shared storage, relative-date, listed-player and changing-during-load explanations appear once in Record information. Village dates remain clickable. Today comparison details retain distinct denominators and deduplicate identical unavailable reasons. Tribe paragraphs are merged, filter summaries shortened and missing-baseline/preview comparison captions compacted. Current and previous snapshot times remain distinct; incomplete, unsaved, cancellation and error warnings remain explicit.

Parent verification passed 16 focused details/Today/tribe/preview checks, syntax and whitespace validation. Independent review passed 19 focused details/Today/history/preview checks and found no actionable findings. Other affected copy assertions were updated without changing data/behavior checks. Loader/parser/history/update behavior and the stable marked latest-loader URL are unchanged. Final-head CI and validated immutable publication are monitored before reporting release success; no browser or game requests were used.

## Version 0.10.1 component snapshot changes

Player and tribe plundered/scavenged cells now show small signed differences beneath their existing values, alongside the established total change. Both components use the same complete, same-mode previous snapshot and independently aggregated historical tribe membership. Percentages, global ranks, column positions and rank-only colors remain unchanged. New/zero/negative behavior matches Total; previews and missing baselines withhold figures. No cache migration or extra ranking requests are needed.

Fourteen focused comparison/history checks passed, including offsetting component changes with unchanged totals, historical tribe membership, both rendered views, local filtering, percentages, New and neutral resource styling. Source and package versions match 0.10.1; syntax and whitespace checks passed. Final-head validation and immutable publication are monitored separately.

## Version 0.10.2 approval channels and village changes

Villages plundered now shows a plain count with a signed previous-snapshot change below, for players and tribes. Resource-only snapshots and incomplete previews do not invent village changes. The expandable per-cell record text is removed; shared date caveats remain in Record information and cell accessibility descriptions retain record context.

The generated Library candidate removes the external bootstrap/updater and automatic opening Today requests, isolates remembered settings, and enforces a proposed minimum 300 ms interval and maximum three concurrent requests. These are candidate settings, not official approved limits. Focused artifact tests verify reproducibility, no opening requests, explicit Today loading, and complete ranking equality under the bounds. The build freshness check runs in the required validation gate.

A selector regression verifies rank changes across two complete Refreshes and cached reopening, with the viewer's tribe pinned first. The original stale-selector report has not been reproduced; selector numbers represent combined-resource rank, not native tribe points rank. No browser or game-account requests were used. Independent review passed 20 focused tests with no actionable findings. Final-head CI and publication are checked separately; live remains empty pending actual approval.

## Version 0.10.3 explicit edition builds

Replaced exact-string Library transformations with shared source modules, explicit edition manifests/profiles and separate development-only bootstrap/updater modules. A built-in Node assembly tool emits the existing readable standalone files without runtime imports or additional dependencies. Both output freshness and syntax are required by `npm run check`; Library-only build/check commands remain supported. The package version supplies both generated version strings. Source modules, generated outputs and maintenance instructions are committed together.

Edition profiles preserve development defaults/options, settings namespaces, Library minimum spacing/maximum concurrency and opening-Today behavior. Development panel hooks retain the existing updater handoff, cancellation, rollback and mount receipt; the Library entry includes no external updater/launcher. The partial-mount fault-injection test now targets the extracted completion hook and asserts that injection matched, preserving failure coverage.

The implementer passed 113 distinct scoped build, Library, parser/ranking, launcher/update, settings, request-bound and Today regressions. Parent comparison against saved pre-refactor artifacts confirms identical bodies for eight exported parser/ranking/cache functions in both editions, with all exports retained. An additional 24 cache UI/history/comparison checks pass. Independent review found no actionable findings and passed freshness/syntax plus 32 build/Library/update/bootstrap tests. No request pace, cache schema, record/rank calculation or visible interface change is intended; this refactor does not claim faster network loading. No browser or game-account requests were used. Final-head CI/publication are checked before completion; live remains unchanged.

## Version 0.10.4 continent presence filter

Added a native Individual players continent selector defaulting to All each launch, with sorted populated K00–K99 options. Public village-export membership intersects tribe/search filters without changing full player records, world ranks, percentages or comparison deltas. Tribes ignores and hides the continent filter. Ownership is from the export at download time, not historical activity. Barbarian-only continents are listed but naturally have no matching owned players.

A shared parser/reader and independent per-origin metadata cache supply membership. One explicit metadata download uses the panel start gate and excludes simultaneous main/Today/update jobs. Full Load/Refresh saves/installs complete rankings before its optional metadata tail; existing cached rankings can use Load continents independently. Opening restores local membership only. Failure/cancellation retains complete rankings and previous valid membership; successful unsaved data remains usable and labelled. Late hydration/downloads cannot replace newer metadata or repopulate closed panels. Disappearing continents are removed and reset selection to All. Ranking cache schema/history and saved preference format remain unchanged.

The reader validates strict seven-field export rows, coordinate orientation and boundaries, complete HTTP 200/no-Content-Range responses, exact response URL, bounded streamed body and inclusive timeout/cancellation. Its separate cache atomically validates/sanitizes one snapshot per origin, persisting only continent codes, public player IDs/memberships and load time. No village names, coordinates or game URLs are stored there. A bounded public range read confirmed the seven-field export at en159/map/village.txt; no authenticated game page or browser was accessed. This is format evidence for one public world, not universal live compatibility.

Twelve data-service checks include actual generated editions; eight UI checks cover filter intersection, rank/percentage preservation, cached opening, failure/unsaved retention, serialization, disappearing continents, close/late races and launch defaults. Parent passed 27 build/Library/continent checks. Existing updater isolation and the paced main→map→Today handoff test were adapted without weakening their assertions; the handoff verifies successful K55 population. Independent review found no actionable findings and passed 20 continent tests plus build freshness/syntax. Final-head CI and release publication are monitored separately; live approval state remains unchanged.

Initial full CI exposed ten older fixture assumptions about three total reads and immediate repeated Refresh capture. Reproduced those failures, added exact canonical map URL/count and successful CSV fixtures, waited for paced job completion, and isolated metadata in the tribe-only regression. All original record/rank/navigation/comparison assertions remain. Metadata interval/concurrency lock checks were strengthened. All 67 affected tests pass together; independent scoped review found no actionable findings in these test-only corrections.

## Version 0.10.5 grouped layout and spacing

Reorganized the panel by task: header load/update/close actions, compact status, collapsed Settings, stable Today above the filters, separate filter/search rows and dedicated pagination immediately above the ranking table. Settings contains existing village/interval/concurrency controls. Map data contains timestamp, refresh and explanatory copy once membership is ready; the initial Load action and all failure/unsaved/cancellation messages remain accessible. Cancel is hidden only when idle, including updater jobs. Horizontal scrolling is isolated to the tables, and groups wrap on narrower screens. No algorithm, request pace, cache schema, preference format/default or launcher protocol changes were made.

Stable search/filter/Today/disclosure DOM preserves drafts, caret, focus, open-state and selection through ranking renders and view switches. The stable self button clears registered native tooltip help when re-enabled; the regression checks both native UI presence/absence and avoids duplicate clears. Empty map status/timestamps and development update feedback are hidden without reserved flex gaps, restoring visibility for meaningful messages. Paragraphs use explicit 6px margins with existing compact info overrides; obsolete heading margins were removed to avoid doubling flex gaps.

The implementer passed 75 affected UI/lifecycle checks before the focused cleanup. Parent final layout/update/continent/Library checks pass 30/30, with both generated outputs fresh and syntax/whitespace checks clean. Independent review passed 46 affected checks and found no actionable findings; focused tooltip/spacing/feedback follow-up review also passed. Offline sanitized previews at 1100px and 520px, including expanded Settings/Map data and long names, were rendered locally and visually inspected. Their minimal game-style CSS is a layout fixture, not a live game compatibility claim. No signed-in game browser/session or authenticated game request was used. Final-head CI/publication is monitored separately; live approval state remains unchanged.

## Version 0.10.6 own continent markers

The continent dropdown applies bold styling and a `(you)` suffix to every populated continent where the current player's ID has village-export membership. It uses existing cached metadata without extra requests, majority/current-village guesses, new storage fields or altered filtering. All remains the default and unmarked; K order/option values are unchanged. Metadata refresh rebuilds markers and removes outdated ownership; missing identity/membership produces no marker.

Extended existing continent checks cover multiple owned continents, unowned/barbarian-only options, identity absence and marker removal. Parent passed 11 focused continent/build checks plus freshness/syntax/whitespace validation. Independent review found no actionable findings and passed three focused ownership checks plus build validation. Native popup font rendering was not visually verified and varies by operating system/browser; the text suffix is the portable identifier. No browser or game requests were used for this patch. Final-head CI/publication is monitored separately; live remains unchanged.

## Version 0.10.7 submission freeze and hourly Library admission

Read the actual Beta zz1 Script Library Rules and submission requirements through an existing signed-in session at Settings → Community Scripts Author → Script Library Rules on 2026-12-03, without logging in, accepting a licence or submitting anything. The explicit once-per-hour world-data restriction required a Library revision. A separate atomic IndexedDB gate now admits ranking modes and standalone continent reads under one per-origin hourly allowance; the full ranking/map tail shares one admission. Starts persist through cancellation, failure, reloads and competing tabs. Invalid, stalled or unavailable storage prevents world collection. Cached displays and explicit personal Today remain usable; local expiry timers do not fetch data. Development skips admission and retains its previous request behavior. Read batching, personal reads, native session cookies and total request volume still require reviewer interpretation; 300 ms/three requests remains a proposal.

The new gate and generated artifact checks passed 15 scoped tests in parent verification, including cross-tab race, exact-hour boundary, cancellation, failure, storage denial/corruption/timeouts, mode/map reuse and development status visibility. Independent review found no remaining actionable issues after fixing a hidden-status display override. Source commit `4f19639e36e0c4d156bcb2f494b8042412747764` passed push/PR CI and immutable development publication.

Frozen Library SHA-256: `d8bbd31b8c54f3264db5191fb495f01a951d647d531b93891e1cc86814c64ecd`. The manifest, copy-ready message, observed-rules notes, requirements matrix and actual JSON/log evidence are under `docs/submissions/combined-daily-records-v0.10.7/`. `tools/prepare-submission.py` reads and verifies the canonical Git blob, creates a checksummed standalone ZIP with safe file names and self-contained documentation, then verifies ZIP CRC/content and exact script bytes. It does not submit or promote a script.

`tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.7/combined-records.js` passed all seven offline integration cases against the staged exact file and verified its source Git blob. The synthetic 402-page collection yielded 3,350 players, 405 requests including probes, at least 300 ms between starts and maximum three active response bodies. Hourly persistence/races, Today normalization, IndexedDB restore, cancellation protection, player/tribe views and combined filters/own-continent marks passed. Virtual pacing is recorded separately from offline CPU/elapsed time; no live performance claim is made. Three offline synthetic Library preview images are labelled accordingly.

Live runtime verification was attempted but the computer-use tool stopped twice because it could not confidently verify the current browser URL, including after the user authorized a retry. No further browser input was attempted after the second stop. Therefore no exact-file live run, live performance or universal world/language compatibility is claimed. The owner must review/accept the author licence and submit manually; reviewers decide approval and scope. Final packaging/acceptance CI is monitored separately. Live remains empty of approved scripts.

## v0.10.8 acceptance request settings

Restores Library intervals 300/100/50/25 ms and caps 64/32/18/6/3, defaulting to 50 ms/32 requests while retaining the persistent hourly collection guard, same-origin isolation and explicit Today reads. Source and generated output changes are limited to the edition profile/header and version; shared ranking, scheduler, cache and recovery algorithms are unchanged. Existing valid saved Library settings remain respected.

Scoped build/hourly/settings checks passed 17 tests. Actual Library artifact/hourly checks passed 15 tests, including matching complete 2,500-player results at 32/50 and capped64/25 with body-inclusive concurrency. Independent source review found no actionable defects. The new frozen packet records exact-byte integration validation separately. No live compatibility or official acceptance is claimed.

## v0.10.9 ranking completeness and player points

Offline regressions exercise premature ends with later occupied pages, delayed prefetches, unexpected table notices, malformed offsets, numeric rank gaps and preservation of the prior snapshot. Legitimate empty pages, ties and unknown rank labels remain covered. Unknown localized empty messages stop the load until their format can be verified.

Point tests cover the public six-field player export, ID joins, zero and missing values, optional export failures, cancellation, cache restoration and the player-only column. The request pacing tests include both public exports. The frozen review packet records separate validation of the exact standalone Library file. No in-game testing or review decision is claimed.

## v0.10.10 player history, record dates and distance

The offline tests cover player points and four independent opponents defeated scores, signed changes, reported zeroes, missing or malformed values, earlier snapshots and paced export reads. Public W159 export format checks on 14 December 2026 confirmed three integer fields per row in all four plain-text OD files. Their modification times differed. No live account or game session was used.

Synthetic panel tests cover hover, keyboard focus, tap, dismissal, the page points observer and independent record dates. Distance tests cover multiple villages, ties, precise boundaries, search and tribe filters, unavailable coordinates and legacy caches. The current review packet records separate verification of the frozen Library bytes.

## v0.10.11 independent distance filter

Offline tests verify a separate unchecked **Within distance** checkbox and a radius input that enables on selection. They cover continent and radius changes in both orders, ties, precise boundaries, tribe and search filters, unavailable coordinates and restoration of resource ranks without further requests.

## v0.10.12 compact panel

A local Chromium preview used the development bundle, synthetic data and approximate game styles with network access blocked. At viewport widths of 945, 675 and 395 pixels the Today section filled its container and no document overflow was measured. At 945 pixels the sample player ranking fit with distance both off and on. Narrower screens retained horizontal scrolling within the ranking table. The preview also covered expanded settings. Live styles and actual data can change wrapping.

Focused tests cover the grouped actions and disclosures, full-width Today table, editable page indicator, navigation, focus preservation, filters, date controls and cached comparisons. Exact Library validation is recorded in the review packet.

## v0.10.13 ranking controls and view alignment

The 79 focused tests covered sorting, filters, snapshot comparisons, the two views, navigation and related build and layout checks. A local Chromium preview used synthetic data and approximate game styles with network access blocked. The view selector, search, pagination, status controls and first ranking row stayed aligned when switching between Players and Tribes across five layouts, including a legacy snapshot, distance mode and narrow screens.

At 945 and 395 pixels, the preview exercised ODA range filtering, sort reversal, dismissal, clearing and tribe text matching without a network request. These checks cover the offline preview only. The review packet records the separate validation of the standalone Library file.

## v0.10.14 hourly refresh, local history and responsive ranking

Scoped checks exercised both generated editions with synthetic responses and IndexedDB. They covered all six Quick Refresh exports, the shared hourly start, cancellation and failure, disabled actions and expiry, a recent collection from before the upgrade, cross-tab notification and restoration. Dedicated history cases covered independent statistics and record baselines, all four comparison options, isolation, compaction, partial data and corruption. The panel tests include passive page observations and preference restoration.

An offline Chromium preview used a synthetic roster of 3,996 players and approximate styles. At viewport widths of 360, 395, 675, 751, 838, 938 and 945 pixels, the document and ranking wrapper had no horizontal overflow in either view. The 838-pixel viewport included a ranking width of 804 pixels with distance active. An additional resize sequence reached 1,080 pixels, reduced the panel to phone width, used the ODA sort and filter controls and returned to the wider table with OD total visible. No game connection was used. Actual game styles and localized number formats can differ.

The review packet verifies the frozen Library file separately. These checks do not establish in-game approval or resolve the review questions about personal reads and batching.

## v0.10.15 personal cache and signature

The 66 focused tests covered same-day restoration after closing and reopening the panel, original collection age, zero values, later page changes, failed refreshes, identity and server-day boundaries, invalid local storage, the author credit and unchanged table points. These tests included both generated editions. The personal cache stays separate from the public ranking cache.

A synthetic offline Chromium preview refreshed the personal row, closed the panel and reopened it at viewport widths of 838 and 395 pixels. It checked the **Cached** timestamp and **Made by Simple Geb** credit with no opening requests or horizontal overflow in either view. No live game session was used.

## v0.10.16 integrity, local diagnostics and rendering

Scoped checks covered village-mode changes, stale-tab preflight, confirmation cancellation, shared cooldown migration and recovery, request cleanup, rate limiting, sparse history retention, rejection of older full writes, rollback after failed updates, and Today validation and timing across midnight. Tests also checked that the history summary matches the selected mode and that clearing older history preserves current records, Quick scores and the cooldown.

An offline Chromium exercise used 3,996 synthetic players, the distance filter and a 250-row page. Typing 1, 10, 100 and 1000 in one burst produced one deferred ranking update, compared with four immediate rebuilds in v0.10.15. Paging kept the table and headings mounted. The first visit to another 250-row page still required rendering those rows. Timing varies by machine, game styles and browser.

At 838 and 395 viewport pixels, opening both Record information and Settings showed coverage, baseline availability, estimated storage and history cleanup without horizontal overflow. The exercise declined and then confirmed cleanup on disposable synthetic data, verified one remaining full snapshot and confirmed that the shared cooldown stayed active. These checks did not contact a game world. The submission packet separately verifies the exact standalone Library file.

## v0.10.17 ranking completeness, history and Today

Synthetic ranking tests interrupted the native page sequence after a later page had already returned players. The checks cover ties, unrecognized ranks, unsupported navigation and a partial reread of the same page. A clamped response containing players already found on the native pages remains valid. The standalone Library validator also checks an empty page at offset 6 after a tied pair at offset 8.

Local database tests cover closing the panel before a legacy map read finishes, retrying an unreadable cache and rechecking the earlier migration marker. Two-tab tests exercise cleanup with a different village-count mode selected and a newer unsaved ranking still displayed. Other checks cover deleted comparisons when a read fails, missing score baselines, overlapping Today reads, a native score during cancellation, replacement score text and a change of player or sitter.

In an offline Chromium session with 3,996 synthetic players and 804 pixels of table space, clicking **Next** immediately after a radius edit opened page 2. A second edit followed by a single click on **ODA** selected that column. With 671 pixels of table space, unusually wide scores on page 2 triggered stacked rows. Returning to page 1 restored the headings and the compact table. The scroll width stayed at 671 pixels on both pages. No game session or live requests were used.

## v0.10.18 refresh timeouts and saved outcomes

A delayed IndexedDB transaction reproduced a lost hourly allowance without any world requests on v0.10.16 and v0.10.17. This is one possible cause of an older snapshot alongside a countdown. Those versions did not retain the reason for the reported incident.

Scoped tests cover the deadline before the database opens, while waiting for a write lock, after a write but before commit, and after commit while the completion event is pending. Only the committed start remains binding. Additional tests cover opening after a failure, cancellation, a missing final outcome, a map failure after the ranking was saved, malformed local data and denied storage. The standalone Library validator closes and remounts the panel after cancelling a refresh, then checks the reason and the hourly timer.

In offline Chromium with 3,996 synthetic players, a real IndexedDB write lock was held beyond the three-second deadline. The panel reopened with **Refresh ready**, the previous ranking, a timeout notice and zero fetches. A manual retry completed with 495 simulated requests and restored the new ranking and public scores after reopening. Separate runs restored the cancellation and HTTP 429 notices with the countdown still active. The 395, 838 and 941 pixel viewports had no document overflow. No game requests or logins were made.

## v0.10.19 cancellation, score integrity and history

In offline Chromium with 3,996 synthetic players, cancelling after the first IndexedDB write succeeded but before its transaction committed sent zero requests and left the hour available. A separate test cancelled after commit and confirmed that the wait remained. Removing the panel on the first fetch stopped the eight remaining ranking reads in the browser fixture. Tests also removed the surrounding game container during Quick Refresh. Both scenarios preserved the last complete ranking.

A truncated HTTP 206 response previously replaced 3,996 rows with 75 and set scavenging values to zero. The same browser fixture now keeps all 3,996 rows and records the partial response and HTTP status. A separate successful run completed 495 simulated requests and restored the new ranking, points and ODA after reopening. The standalone Library validator rejects HTTP 206, Content-Range and hidden score digits.

Other focused checks cover hidden ancestors and digit fragments, native thousands separators, unchanged Today readings across relaunches, category switches and recovery from an initial placeholder. Cross-tab tests cover the displayed village-count mode, retaining unsaved rankings, cleanup during failed or superseded reads, and restoring a newer retained Quick observation. Timed comparisons require a common player and score, including zero, and may use an older eligible reading within the existing window. Removing the selected continent during Quick Refresh resets the filter while preserving an accurate map save status.

All data in these checks was synthetic. No live game session or world allowance was used.

## v0.10.20 startup, player changes and score history

An offline Chromium replay held an IndexedDB write lock while the panel opened. Full Refresh stayed unavailable and sent zero requests until the panel restored 3,996 saved players. A simulated HTTP 503 then left all 3,996 players visible, including after the panel reopened. Scoped checks also cover the three-second deadline for a blocked ranking read and opening with only the opposite Villages setting cached.

Separate browser checks switched players and returned to the original player, restored an inconsistent category selection and simulated a failed Today read. The panel ignored the stale page values and preserved a valid same-day reading with its original time. Changing the active village from 500|500 to 700|600 changed the nearest player. Changing player removed the personal highlight and disabled the shortcut. Clearing history in one tab during another tab's refresh left both tabs and the reopened panel showing the same change of +133.

Focused checks cover partial score exports, zero values and older history formats. Other cases simulate stalled cleanup of rejected ranking and personal responses and verify cancellation and the original request deadline. The standalone Library validator rejects scores split across lines and mixed thousands separators while accepting consistent grouping.

All game responses and players were synthetic. No live game session or world allowance was used.

## v0.10.21 refresh integrity and account changes

In offline Chromium, three simulated HTTP 200 responses ended at the five-column ranking header. The previous version reported success and replaced a 3,996-player ranking with an empty one. The new build stopped at the first incomplete page and kept all 3,996 saved players through reopening. The hourly countdown remained active because the request had started. A separate replay held an IndexedDB lock until the local read timed out. Returning to the tab after releasing the lock restored all 3,996 players with zero game requests.

Cancelling Quick Refresh at the ranking transaction's completion event left the displayed and saved score at 152 before and after reopening. The panel reported that the statistics were saved and the map update was cancelled. Focused tests also cancel a full ranking save and a map save at commit, and cancel a map write before commit. The last case preserves the previous map and the newly committed Quick scores. With distance filtering off, changing the active village on page 2 and clicking Next opened page 3. Player links followed the new village.

In a two-tab test with a simulated clock, the later collection saved a total of 80 before the earlier collection returned 40. The later result stayed saved with its original comparison of +51. Other checks exercised history cleanup during panel closure, quota recovery, stale map and statistics writes, and retrying an interrupted local read after a tab notification. A simulated Retry-After pause blocked subsequent personal and world actions independently of hourly admission. Expiry sent no requests.

Both editions ignored a score that arrived between closing on a placeholder and reopening under another account. Two updates during a personal read preserved 1,250 scavenged, 110 plundered and 18 villages, with a total of 1,360. Additional checks covered expired sitter links, tribe changes and the personal shortcut. The Library validator also exercises the interrupted HTTP 200 response on the pinned artifact.

These checks used synthetic data. They required no live login, game requests or world allowance.

## v0.10.22 pagination, server pauses and recovery

A Chromium replay started with 3,996 saved players. The intact three-player fixture fetched the second page and saved all three players. Cutting the HTTP 200 response off just before the Next link had previously saved two players. The updated build rejected the interrupted pagination after one request and kept all 3,996 cached players after reopening. The standalone Library validator covers both header and pagination interruptions.

A second tab received a 120-second server pause while Full Refresh was waiting on an IndexedDB lock. The waiting tab made zero requests and its persisted next-allowed time stayed at zero. The server pause still applied. A separate test confirmed that a committed start counts. With 50 ms selected and a simulated 90 ms synchronous storage delay, the first three Chromium requests started at 0, 54 and 108 ms. The earlier build had started the second request at 1 ms. Clock-skew checks used a five-minute difference and covered both short and long HTTP-date delays.

Both editions rejected a standalone personal-best notice as a Today score. Reopening after midnight left an old score blank when the previous day's clock had been unavailable. A delayed Today response of 40 could not replace an intervening saved 51 with the same server second. This check covers an observable intervening write. Browser localStorage offers no atomic comparison and write across tabs.

After a failed map refresh during a village switch, the distance order matched the new origin. Profile links stayed on village 8 after a fragment change and reopening with village 7 in the address. Reopening during a Quick save showed the saved statistics and the cancelled map update. Switching to another saved village-count mode hid both failed-save warnings and kept the latest attempt in Settings.

Retrying a failed comparison read after cleanup restored +133. Totals of 25, 35 and 45 with a failed save at 35 showed +10 in the still-open panel after storage recovered. Removing the nearest compact observation made Record information and the 24-hour comparison both use the same earlier valid observation.

All players, clocks, responses and failure conditions in these scenarios were synthetic or simulated offline. No live login or game data collection was used.

## v0.10.23 access failures, Today values and distance ranks

Both standalone builds passed the freshness and syntax checks. All 103 focused cases passed across the distance, header sorting, Today cache, Today panel, refresh reporting and export scheduling tests.

- With **Villages** off, a simulated login or verification page on the personal village read stopped Full Refresh before any public exports. The previous snapshot and committed hourly wait remained intact. HTTP 401 and 403 stopped the remaining exports. A missing optional reading still allowed a valid ranking.
- After an on-page change from 1,300 to 1,500 scavenged, a failed personal read kept the total at 1,510 and the saved row at 1,310. A newer complete reading from a second tab took precedence on equal category times.
- The same two players ranked first and second through both Search and the Player column filter. Reverse sorting, a Rank filter, radius edits and returning to world ranks required no requests.

All game responses and players were synthetic. The review packet records separate checks against the pinned standalone Library file.

## v0.10.24 full collection progress

Both standalone builds passed the freshness and syntax checks. All 47 focused tests passed for map handling, refresh reports, elapsed time and optional score warnings. The regression checks held the map download or the map write open. The ranking remained usable, and the main status continued to show map progress. Separate checks covered success, failed download, failed save and cancellation.

Offline Chromium reproduced the original workflow with a two-second delay on the village export. With the new code, a first load and a later refresh in Tribes showed **Ranking saved. Updating the map…** during the delay. Closing early preserved the saved ranking, any prior map and the hourly countdown. Waiting for completion saved the new map and enabled distance filtering after reopening. Reopening made no additional requests.

These checks used synthetic data and local responses. The review packet records the checks against the pinned Library script.

## v0.10.25 map warning recovery

Both standalone builds passed the freshness and syntax checks. All 77 focused tests passed across the refresh report, Quick Refresh and continent filter tests. The new cases reproduced stale map warnings in v0.10.24 after a failed or cancelled Full map download, an interrupted Quick map save and a successful retry in a second tab.

Offline Chromium tested both editions with a simulated HTTP 503 on the village export. With the panel still open, the simulated clock advanced past the shared hourly wait. The retry made one village request and cleared the old warning. The player count, original elapsed time and +120 resource change stayed visible. The new map added the player one field away. Reopening restored the updated distances without more requests.

All game responses and players were synthetic. The review packet records separate validation of the pinned Library file.

## v0.11.0 personal performance and player history

Both standalone builds passed the freshness and syntax checks. All 143 focused tests passed across the new history stores and panels, Today cache and clock, comparison windows, sorting, distance, layout and build contracts. The new panel tests reproduced the missing estimate and graph buttons on v0.10.25.

Offline Chrome used 3,996 synthetic players at viewport widths of 945 and 395 pixels. Both editions displayed a cached estimate and expanded player history without horizontal overflow. The first player by distance had world rank 420. Switching metrics and ranges kept that rank, and Escape closed the expansion. Development also displayed a comparison with one matching day after two simulated server dates. These interactions made no external requests.

The review packet records separate offline checks of the pinned Library script. These checks used synthetic data and do not establish live game behavior.

## v0.11.1 native Today updates with an expanded graph

The new regression failed on both v0.11.0 editions. A score change with the graph open left the total at 325 instead of 395. Both v0.11.1 editions displayed 395 and a projection of 760 while preserving the graph. All 55 focused tests passed across the performance panel, passive updates, Today cache and personal score layout. Both standalone builds passed the freshness and syntax checks.

In offline Chrome, both editions restored a cached reading with 3,996 synthetic players. With a player graph open, a change from 3,219,523 to 3,500,000 scavenged updated the estimate from 11,106,210 to 11,521,779. A further change with Scavenged selected on the graph and another after closing it also updated Today. No extra requests were made. Live gameplay remains unverified.

## v0.11.2 player graph and two-tab Today recovery

Both standalone builds passed the freshness and syntax checks. All 81 focused tests passed for player history, the personal panel and cache, native scores, tribes, sorting and distance. The new tests reproduced the graph order, range and first-reading issues and the two-tab score rollback in v0.11.1. Failure and cancellation now keep newer verified changes. Replayed markup, same-second ties and older values leave a newer saved reading intact.

Offline Chrome used 3,996 synthetic players at widths of 945 and 395 pixels. The icon preceded the profile link, the graph opened on 24 hours and the single reading showed one marker without a line. Both widths fit without horizontal overflow. In a separate two-tab Library check, a failed refresh kept the newer 80,000 scavenged, 190,000 total and 492,227 estimate. The original complete 155,000 reading remained in the daily log until a successful refresh.

All observations were synthetic. Live gameplay remains unverified.

## v0.11.3 graph choices across players

The new regression reproduced the reset to Points and 24 hours on a second player in both v0.11.2 editions. All 14 focused history and panel tests passed in v0.11.3, including missing scores and the temporary fallback when a snapshot omits village counts. Both builds passed freshness and syntax checks.

Offline Chrome used 3,996 synthetic players in development at 945 pixels and the Library build at 395 pixels. ODA and 7 days stayed selected on a second player, after closing the graph and changing pages, and after returning from Tribes. The chart and overview showed each player's own ODA with the correct comparison period. Reopening the entire panel restored Points and 24 hours. These interactions made no external requests. Live gameplay remains unverified.

## v0.12.0 favorites, biggest gains and player comparison

Both standalone builds passed the freshness and syntax checks. The 107 focused tests covered Favorites, ranking filters, distance order, the comparison graph, history reads, the single-player graph, Today updates, layout and previews. An additional page transition in the gains test caught a period change leaving the player on the second page. The corrected test starts the new order on page one. The five-player cache check measured a single index lookup and one read per eligible observation.

Offline Chrome used 3,996 synthetic players. The Library build showed five favorites and eight observations per player over seven days at 965 and 395 pixels without panel overflow. The checks exercised signed gains, different chart ranges, legend highlighting, keyboard navigation, selection limits and reopening. The development build also displayed the controls at 945 and 395 pixels. In a separate check, starring and removing players updated a second tab running the other edition. Add me and two selections across pages stayed together on one chart. Changing accounts cleared the comparison and active stars.

All data was synthetic. The new controls made no game requests. The review packet records separate validation of the pinned Library script. Live gameplay remains unverified.

## v0.12.1 graph choices and tribe sorting

The new regressions reproduced both issues on v0.12.0. All 20 focused tests passed on v0.12.1 across `gains-view`, `player-tools`, `player-comparison` and `player-history`. They cover graph changes in both directions, adding and removing players, switching views, and sorting a player heading to end Biggest gains. Both generated scripts passed freshness and syntax checks.

Offline Chrome used 3,996 synthetic players in each edition. With distance enabled, sorting Tribes kept the same Combined record gains leader on return to Players. After changing settings on both graphs and closing the individual graph, adding a third player kept the seven-day Points changes at −2,718 and +8,432. Neither run made a game request. Live gameplay remains unverified.

## v0.12.2 favorite placement and changes between graph points

New checks reproduced the previous star placement and the missing changes on both v0.12.1 builds. Focused tests cover the star and comparison checkbox as independent controls, pointer movement, clicks, keyboard navigation, positive and negative changes, zeroes, rank direction, gaps and the start of each graph.

Offline Chrome used 3,996 synthetic players at 1,040 pixels in development and 395 pixels in the Library build. Stars appeared to the left of ranks with and without comparison checkboxes, including in Favorites and with four-digit distance ranks. Neither ranking scrolled horizontally. Hovering the same reading in the two graphs showed +133 in both. The first point had no change. Neither check made a game request. Live gameplay remains unverified.

## v0.13.0 tribe performance

Focused offline checks covered both editions, players missing from resource records, membership changes and per-member averages, separate OD coverage, map transfers, first readings, legacy caches and history cleanup. A simulated refresh produced a total points change of −189 and continuing-member growth of +11 across two players. The average was +5.5. Both estimates survived a cached reopen. The panel tests used six simulated export reads per refresh and none for changing tables or periods.

Offline Chrome showed 12 synthetic tribes in a 3,996-player world at widths of 1,040 and 395 pixels. Expanded rows, sorting, older periods and switching back to Records fit the ranking area without horizontal overflow. No game requests were made. Live gameplay remains unverified.

## v0.14.0 panel layout and column controls

Across 98 distinct focused checks, both builds covered collapsed Today updates, day and identity changes, local preferences, unavailable storage, paging and cached rows. The new column checks also covered separate layouts, sorting and filtering temporarily visible gains, and the width of expanded player and tribe details.

Offline Chrome used 3,996 synthetic players. With distance and Biggest gains active, neither the panel nor the ranking overflowed horizontally at 19 widths from 320 to 1,200 pixels. At 1,040 pixels in development and 395 pixels in the Library build, the preview exercised Today, column choices, player comparison, daily history and both tribe tables. Collapsing Today freed 70 and 151 vertical pixels respectively in these examples. No game requests were made. Live gameplay remains unverified.

## v0.14.1 Tribal Chronicle

Both builds show **Tribal Chronicle** beside the running version and keep the original script paths and browser storage keys. All 31 focused panel title and launcher checks passed. Offline Chrome confirmed the renamed header, Today toggle and column controls at 1,040 and 395 pixels with synthetic data. The Library validator verifies the name on the manifest, generated file and rendered panel. No live game session was used.

## v0.14.2 ranking width

The original display wrapped Swedish Empire and The White Tiger in a simulated 960 px game column. In offline Chrome with 3,996 synthetic players and a 1,560 px window, the revised panel used 1,074 px and the game column stayed at 960 px. The example names fit on one line. The ranking fit the panel at 13 tested widths between 320 and 1,600 px, including after switching views, paging, changing visible columns and opening a comparison or player history. A separate Library check exercised a clipping parent, a sidebar and a fixed 960 px native page wider than the viewport. In that case the game itself can still scroll horizontally, while the ranking fits the window.

The regression test models a fixed game column during resizing, including zoom narrower than that column. The layout, column, updater and width checks passed. Browser checks used offline fixtures. Live game layout and market compatibility remain unverified.

## v0.14.3 red section bars

The focused layout, sorting, Today, width and color checks passed. The new regression exercises a column filter and an expanded player chart to distinguish the ranking headers from the nested history table. Offline Chrome used 3,996 synthetic players in the development build at 1,560 px and the Library build at 395 px. Both showed the red section bars, light comparison controls, gold sort marker, highlighted filter and collapsed total. The ranking fit its container in Players, player history and tribe Performance. No game requests were made. Live game styling remains unverified.

## v0.14.4 compact rankings

Regression checks cover grouped and split collection times, separate record and statistics dates across New Year, short controls, player and tribe leader percentages, zero scores, unchanged deltas and missing dates. The Today checks verify that the total, plundered and scavenged projections survive reopening and that failed saves remain visible.

Offline Chrome used 3,996 synthetic players. The development panel measured 1,003 px in a 1,560 px window with a 960 px game column. The Library panel measured 377 px at a 395 px viewport. Rankings, player history and tribe performance fit without horizontal overflow in both fixtures. Keyboard focus showed a record percentage and blur dismissed it. Live game verification remains outstanding.

## v0.14.5 fixed request limits

Both generated scripts passed freshness and syntax checks. Offline tests cover old saved settings, response-body limits, request starts after storage checks, cancellation, retries, ranking and map handoffs, and Today. The synthetic timing benchmark compared the fixed settings with callers requesting 25 ms and 64 slots at five body latencies. Timings and complete results matched for all 405 ranking requests and all three personal reads in each pair.

Refresh today remains independent of the hourly world allowance pending guidance. Server pauses apply to both. No game session was used.

## v0.14.6 short ranking pages

The reported v0.14.5 message named the populated successor at scavenging offset 2300. An offline reproduction used 25 rows per page with 24 at 2275 and a populated 2300. It reproduced the failure. The original game response was unavailable, so the cause of the short page remains unknown.

Both rebuilt editions passed freshness and syntax checks. The 67 focused checks covered ordinary traversal, short pages from discovery and normal reads, pacing, cancellation, lost IDs, changed links, persistent gaps, the single-attempt limit and a legitimate short final page. Mounted development and Library panels kept the previous ranking, the original one-hour deadline and access to Refresh today after a persistent gap.

## v0.14.7 refresh recovery

The v0.14.6 reproduction started Quick or Map 100 ms after the final Today read and cancelled during the remaining 200 ms. Both editions recorded an hour with zero world requests. The v0.14.7 mounted tests stop all three world actions during that wait or when offline. An immediate map start then succeeds. A committed hourly start still survives failure, cancellation, reloads and competing tabs.

Offline checks covered an interrupted fetch, a stream failure and a stalled response. Only the affected file can repeat, once, at the existing pace. Tests also covered invalid UTF-8, HTTP errors, cancellation, server pauses and the existing short-page bound.

Both editions passed mounted Full, Quick and map-only save recovery checks with synthetic game responses and IndexedDB. They preserved original times, previous records, tribe positions and the hourly deadline with zero retry requests. Separate cases covered repeated storage failures, a newer save in another tab and a failed map download during a server pause. The generated builds passed freshness, syntax and Library isolation checks. No live game session was used.

## v0.14.8 incomplete rankings and saved statistics

The reported scavenging page at offset 2275 had 24 of 25 records on both reads, followed by more records at 2300. Synthetic tests cover a complete replacement, complementary readings, a repeated gap and conflicting evidence. The screenshot establishes the missing row count. The reason for the missing record in the game remains unknown.

Both standalone builds passed syntax and freshness checks. Mounted tests verify that an incomplete ranking leaves the saved Full intact, that switching views makes no game requests and that a first collection without a saved roster cannot run Quick. A matching roster allows statistics and map updates under the original hourly start. The checks include a navigation gap, cancellation, server pause, local save retry and reopening. The two-tab tests cover a newer saved Quick arriving while this panel holds a newer unsaved Full. All checks used local fixtures.

## v0.14.9 refresh integrity

Offline replays used the same synthetic change in both editions. A player entered at rank 90 or moved up from 101 as offset 75 was requested. In v0.14.8 an earlier read of offset 100 could turn an unchanged score of 1,800 into zero or produce a duplicate. In v0.14.9 the pages arrived in native order and the score remained 1,800 in both scenarios. The game can still change between consecutive requests.

The first-page checks covered a transient 24/25 response, a persistent gap, conflicting IDs, a changed next link and a second gap in the same category. A linked empty page could not hide later records. Separate checks covered a visible prompt before each world action, hidden controls, HTML or mislabeled login data returned by an export, verification during the last map read and going offline before Quick fallback. The original hourly deadline stayed intact after an admitted start. Both standalone files passed freshness and syntax checks. No live game session was used.

## v0.14.10 ranking and cross-tab regression checks

The offline ranking fixtures cover an interior replacement that moves a player after the successor was read, an unexpectedly empty first page, and earlier endings on first and short pages. The key check is whether the last complete ranking survives when the new result cannot be verified. For the first page without a Next link, an empty adjacent response can confirm a shorter ranking. A repeated first page cannot.

The two-tab fixtures share one synthetic game origin across the development and Library editions. They hold response bodies open during Full and Today, try a competing action in each direction and attempt two simultaneous Today reads. A refused action must leave the request count and hourly allowance unchanged. After the first collection ends, a manual Today read must work during the world cooldown.

These are offline cases. The candidate packet records the checks run on the frozen Library file. Browser compatibility, live timing and permission to use this request profile still require review.

## v0.14.11 refresh regression checks

Use a previously populated ranking in the same village-count mode. Simulate a short or empty final page, a missing category entry for a player who remains listed and a complete removal. Check recovered and conflicting final pages, an explicit zero and the single recheck limit. Confirm that an incomplete ranking leaves the previous complete records intact and any eligible Quick fallback uses the original hourly start.

Fail the initial local lookup and attempt a full collection. Verify recovery on a successful reread and no hourly start if the lookup fails again. While the browser can still cancel a pending hourly start, simulate an offline browser or a visible verification prompt. Check that the deadline stays unchanged. After the start commits, an interruption must preserve the new deadline.

The submission packet identifies the exact Library file and its offline results. These checks do not establish live compatibility or approval.

## v0.14.12 refresh regression checks

Use two tabs sharing local storage. Withhold an update notice, then confirm that the next full collection checks the latest saved ranking. Switch village-count settings with only one ranking saved. Check shared resource coverage and verify that comparisons and Quick Refresh stay in the selected mode.

In a partial view, omit a previously positive score from a second category. Verify the missing value and minimum combined total. During an eligible Quick fallback, check the first export against a parallel ranking request’s HTTP 429 retry delay. These are offline checks.

## v0.14.13 refresh regression checks

Cancel while the panel checks the saved ranking. The progress message must clear and the hourly allowance must remain available. A failed lookup of the other setting must also stop the refresh before the first game request.

Seed both **Villages** settings with different Full times. Give the older Full a newer Quick reading. Omit a previously positive resource score from the next collection while keeping the player in another category. Verify the newest Full protects the shared record and the selected setting still controls village coverage, history and Quick eligibility.

Simulate redirects on ranking pages, **Refresh today**, the personal village supplement with **Villages** off and public exports. Check that collection stops without following or retrying the request. Verify the committed hourly deadline and any data already saved. These are offline checks.

## v0.14.14 player size filter

With 20,000 viewer points, check that 999 and unknown scores disappear while 1,000 and 1,001 remain. At 20,001 viewer points, the minimum is 1,001. Check the game page score first, then the viewer’s ranking row when the page score is missing. Verify that missing viewer points and incomplete rankings disable the checkbox.

Check **Players** and **Favorites** with **Within** enabled. Assign distance ranks after filtering by size. Verify unchanged global ranks and tribe totals, no additional requests or stored preference, and a cleared checkbox on reopening.

## v0.14.15 final pages and refresh controls

In offline fixtures, omit a middle rank on a short final page. Try a first load and a ranking that has grown since the last Full. Verify recovery when the row returns, rejection of a persistent gap and no second recheck if the category has used its allowance. A normal short ending with consecutive ranks needs no extra read for a rank gap.

Change the size or distance filter as the hourly wait ends. Check that eligible actions become usable without another click or a page reload, that a remaining server pause still applies and that expiry sends no requests.

## v0.14.16 missing last player

In both editions, start with a saved Full ranking. Add a newcomer above the last player and omit the last row from a short final page. Keep consecutive ranks and the previous count. When the missing player’s previous positive score fits at the bottom, return the row on the single recheck. Verify the recovered ID and score, unchanged original IDs and ranks, and one hourly start.

Repeat with a genuine departure from every category. Confirm that the panel can save the new ranking without restoring the missing player’s old score. If the player remains listed elsewhere, verify that a missing positive record still protects the last complete ranking.

## v0.14.17 linked empty final page

In both editions, simulate each final page size from 1 through 25. Add a newcomer and omit the last player so the count still matches the previous Full. Return the player on the recheck and verify the saved ID and fresh score.

For a one-player final page, the first response is empty. Link to it from a full page and test a missing positive score below and tied with the last visible score. Check that the script rereads only the linked offset once, with one hourly start. Remove the link while keeping the count unchanged and verify that the script stops at the full page. Also check a genuine departure and a category that already used its recheck.

## v0.14.18 empty middle page

In both editions, start with 75 positive records and pages of 25. Return an empty middle page at offset 25 with a Next link to 50. On the recheck, return all 25 rows with the same link. Verify the request order of 0, 25, 25, 50 and the complete saved ranking.

Try an empty or short replacement, a changed link, missing or incorrect ranks, scores out of order and duplicate IDs. Check that a failed recovery preserves the saved Full, any eligible Quick fallback uses the original hourly start and no category gets a second recheck. Keep the existing empty final page checks.

## v0.14.19 linked empty page without a prior count

In both editions, start with a full page at offset 0 and an empty page at 25 that links to 50. Try a first load, a ranking that has grown beyond its previous count and a first load with **Villages** enabled after a resources-only Full. Verify the request order of 0, 25, 25, 50 and a complete saved ranking after valid recovery.

When the previous count does not establish a middle page, return an empty or short reply on the recheck. Confirm the script checks the adjacent page before accepting an end. Repeat with unseen players on that page and verify that the gap prevents saving. Keep the full replacement requirement when previous positive records extended beyond the page. Check for duplicate IDs, changed navigation, invalid ranks and scores out of order.

Verify unchanged first-page behavior, no added probes of unlinked pages and at most one recheck per category. Confirm that a failed recovery preserves the previous Full and any eligible Quick fallback uses the original hourly start.

## v0.14.20 empty first page with a Next link

In both editions, start without a previous positive count. Return an empty page at offset 0 that links to 25. Repeat when first enabling **Villages** after a resources-only Full. Verify the request order of 0, 0, 25 and check that the initial blank response supplies neither preview rows nor Today scores.

Return all 25 players on the recheck with the same link, numbered ranks, scores in order and unique IDs. Try a short replacement, a missing or changed link, invalid ranks, reversed scores and duplicate players. When both opening reads stay blank with the same link, verify that an empty successor allows a genuine empty category and a populated successor prevents saving.

With no prior positive count and no link, confirm there is no extra read. With prior positive records, two blank opening reads must still preserve the saved Full. Check that the first page shares the single category recheck and the original hourly start and request limits remain in force.

## v0.14.21 shared ranking checks and partial results

In both editions, simulate two separate short scavenging pages. With **Villages** off, allow two extra reads across the entire Full collection. With it on, allow three. Spend the allowance in a single category and split it between categories. Check that the same category and offset never get a second verification attempt, even after a timeout. Confirm that the adjacent end check counts against the ordinary page limit.

Move a player across a boundary between two pages. Verify a consistent recovery and two independent shifts at different offsets. Repeat with duplicate IDs, rank gaps, ties at the affected boundary, scores out of order or a changed Next link. Check that a reread at offset zero does not supply Today twice. Confirm that unresolved rows cannot replace the last complete ranking. Return stable gaps on two pages in the same category. Check that the partial view identifies both, omits unverified data and shows lower bounds for incomplete totals. Check the same case without a saved Full. Reopen the panel and verify that no partial data entered the complete ranking cache, comparison history or graphs.

Record the request sequence with fast and slow responses. Check that ready adjacent pages can run close together and an outstanding response does not stall other ready categories. Keep at least 300 ms between starts and at most three requests in flight through body completion. Confirm unchanged hourly admission, server pauses, cancellation and the eligible Quick fallback on the matching saved roster.

## v0.14.22 consecutive page failures

Use synthetic rankings in both editions. Keep the original hour, at least 300 ms between starts and at most three active requests, including bodies. Count no more than one recheck per category and offset and at most two in total, or three with **Villages**.

- Repair an earlier page, add a newcomer and temporarily omit the final player. Verify the fresh final score both when the player only scavenges and when listed elsewhere. Exhaust the allowance and verify that an unresolved omission prevents a complete save.
- Follow 24 of 25 entries with a blank page that still links ahead. Restore both on reread and verify every score on first load and with a saved Full. Check a lost link, a genuine ending and a persistent blank where the previous Full contained players.
- Move player 61 to rank 48 and leave Next on the short last page. Accept a verified shift when the successor is an empty terminal page. Reject another forward link, a populated successor or a changed record.
- Omit ranks 50 and 75 on neighbouring pages of a 99-player ranking. Verify all 97 observed scores remain visible, the missing values stay unknown and the result cannot be saved as complete. Repeat with the second gap at rank 62.
- On first load, invalidate the sole preview during a boundary check. Confirm the table clears, an explanation appears and no ranking is saved. Repeat with a valid partial view and with a saved ranking.

## v0.14.23 missing records at the end of a ranking

Use offline rankings in both editions. Record the offsets within each category. Keep one hourly start, at least 300 ms between starts and at most three active requests through body completion. Allow two verification attempts across the resource rankings or three with **Villages** enabled, with at most one per category and offset.

- Start with 51 or 75 saved scavengers. Return 24 rows at offset 25 and an empty page with no further link at offset 50. Restore the missing rows on reread. Verify offsets `0, 25, 50, 50, 25`, the fresh scores and the complete player list. Repeat with a persistent blank at 50. Keep the saved Full. Also try a genuine empty end without prior evidence of missing players and check that the blank page needs no reread.
- Start with 74 players. Add player 75 at rank 39 and omit player 74 from the last page. After verifying the movement at offset 25, verify the last page at 50. Check offsets `0, 25, 50, 25, 50`. If the last page links to an empty terminal page, expect `0, 25, 50, 75, 25, 50`. Compare the recovered player’s score against the new reading. Also try a genuine departure from every category.
- Change the displaced player’s score, repeat an earlier ID, introduce a false tie or exhaust the allowance. Verify that an unresolved ranking leaves the previous Full intact. Any eligible Quick fallback must use the matching saved roster and the original deadline.

## v0.14.24 ranking growth, partial results and server midnight

Use offline examples in both editions.

- Save 50 players. Insert a newcomer at rank 50. Return 24 rows at offset 25 and a blank at 50. Restore the full page at 25, then the displaced player at 50. Check offsets `0, 25, 50, 25, 50`, all 51 fresh records and the original hourly deadline. Try a confirmed departure and exhausted checks. Keep one verification per category and offset, two in total or three with **Villages**. Preserve the saved Full on an unresolved gap and use only the matching roster for an eligible Quick fallback.
- Enable **≥ 1/20 of my points** and **Within**. Open partial results and confirm the size filter is inactive. Return to the eligible complete ranking and verify the checked state, displayed players and distance ranks. Repeat with the filter off. Reopen the panel and verify it starts off.
- Keep the page on yesterday’s date while a fresh complete Today reading shows the new server day. Check that stale scores and the midnight estimate stay hidden while the dates disagree. Let the page catch up and refresh Today. Reverse the dates and verify an older reply preserves the newer valid cache. Confirm no extra requests from the filter or date checks.

## v0.14.25 tied records, saved favorites and midnight

Use offline examples in both editions.

- Start with 74 players in **Villages plundered**. Add a newcomer and omit player 54 from a tie on the short last page. Give that player a previous positive record equal to the observed tied score. Verify offsets `0, 25, 50, 50`, all 75 records on recovery and the original hourly deadline. Repeat without a matching tie, with a genuine departure, with conflicting ranks and with no checks left. Preserve the saved Full on unresolved results. Keep at most one verification per category and offset, two in total or three with **Villages**.
- Start in Tribes and open partial results. Check that Favorites immediately shows only verified starred players. Return to the complete ranking, select two players for comparison and reopen partial results. Include a selected player missing from the partial roster. Confirm comparison stays unavailable until the complete view returns, then check both selections and zero new requests.
- Return personal scores from both sides of server midnight while the page still shows yesterday. Try Refresh today and Full Refresh with and without **Villages**. Reject the mixed reading. Check that yesterday’s scores and projection stay hidden, including after a stale native score update. Confirm no mixed row enters storage or history. Repeat with a valid newer cache and verify it survives. Check for zero automatic retries.

## v0.14.26 continued collection and saved partial results

Use synthetic rankings in both editions. This exercise models the reported failure without contacting the game. The fourth offset is an additional test case.

- Start with a saved Full and 4,071 players per ranking, 25 per page. Enable **Villages**. Omit rank 1075 at scavenging offset 1050, rank 1950 at resource plunder offset 1925 and rank 1225 at village plunder offset 1200. Return each gap unchanged on verification. After those three reads, omit the last row at resource plunder offset 2100.
- Keep the remaining ranks consecutive and both boundaries valid around offset 2100. Follow the remaining links, including the final page. Exclude every row of the unchecked page. Show all four offsets with their categories and reasons. Verify unknown scores, lower bounds on incomplete resource sums and intact scores after the skipped page. Confirm that a missing village count alone leaves a known combined resource total unchanged.
- Break a boundary and confirm that the affected ranking stops. Allow other safe categories to finish. Check a cancellation, an access failure, a transport failure and a server pause separately. Confirm one hourly start, at least 300 ms between starts and at most three active requests through body completion. Repeat without **Villages** using two shared checks. Allow at most one verification attempt per category and offset.
- Check that the matching saved Full still supplies the Quick roster and the resource history. Try both a successful and a failed Quick fallback. Without a matching complete roster, verify that partial rows cannot enable Quick. Reopen with both results, then with only a partial result. Start on the complete ranking when available. Switch views without requests. Check every issue again, then inspect history and graphs for contamination.
- Save a newer partial result in the same mode. Verify only the latest partial result is restored for that game origin and mode. Try an older write from a second tab, change the mode and simulate a failed partial save. Confirm the last complete ranking and committed cooldown survive. Save a newer Full and check that it clears only the corresponding partial result.

## v0.14.27 ranking order, ties and interrupted loads

Use offline fixtures in both editions. Keep one hourly start, at least 300 ms between request starts and no more than three requests in flight through body completion. Count at most two shared verification reads with **Villages** off and three with it on, with one attempt per category and offset.

- Return a short interior **Villages** page with an ambiguous tie on both reads. Keep the affected rows out of partial results. Confirm the other rankings can finish, later resource scores remain visible and missing village counts show as unknown. Check the reported category and offset. A transport or access failure must still stop collection.
- Use 50 players with two players at rank 8 and the next at rank 9. Omit player 36. The last rank is 49 for the 49 visible rows, but rank 35 is missing. Expect a single reread at offset 25. Check a corrected last page and a persistent gap. Include valid rankings with ties, both with and without a jump immediately after the tie. Confirm an unresolved gap never becomes a zero or a complete snapshot.
- Make the first score on a numbered page exceed the final score on its predecessor. Verify one reread of the preceding offset within the shared allowance. Restore the order with the same IDs and links. Try changed players, reordered IDs, changed navigation, a persistent score conflict and exhausted verification reads. Keep disputed data out of the complete ranking and all comparisons.
- Start with a saved partial result and no complete snapshot. On the next eligible load, try cancelling and separately return HTTP 429 with a server pause. Check that the original rows, timestamp and issue details remain available without reopening. Confirm no extra requests, no Quick roster from partial rows and no change to the committed hourly deadline. Repeat with a saved complete ranking and verify both views. Cancel during the first partial save and check that the loading message clears.

## v0.14.28 ties, page changes and missing records

Exercise these cases offline in both editions. Keep the same hourly start and the same shared verification allowance of two reads, or three with **Villages**. Check at most one verification attempt per category and offset. Keep at least 300 ms between starts and at most three active requests through body completion.

- Tie three players at rank 31. Try rank 32 and rank 34 next. Both are valid ways to count the tie. Return rank 33 instead and verify the gap cannot enter a complete result. Check a successful recheck and a persistent omission. Repeat with the tie spanning pages.
- Start with a tie followed by the next consecutive rank, so subsequent ranks are lower than row numbers. Move player 63 into position 40. Confirm offsets 0, 25, 50, 25, 75. The preceding page gets a single recheck. Recover only a single insertion with compatible IDs, order, dates, scores, ranks and navigation. Try a changed link, a second change and a tie in the disputed sequence.
- Return 24 rows with a link to offset 25 on both reads of an opening page. Separately, restore the short **Villages** page at offset 50 to full length with players 55 and 56 exchanging ranks. Verify that the affected ranking stops, healthy categories finish and the partial result excludes the disputed rows. Confirm an unverified opening page supplies neither a preview nor Today.
- Start with 74 players. Give player 73 zero plunder and player 74 a positive record. Omit both from plunder but keep them in scavenging. Check that the verified rows survive reopening as a separate partial result. Only player 74 should have an unknown plunder score and a minimum combined total. The issue should identify the category without guessing a page offset. Repeat for village counts and verify that the resource total remains known. Repeat with an explicit zero and a player who leaves every ranking. Verify unchanged complete records, comparison history and Quick eligibility after an unresolved omission.

## v0.15.0 verified totals and provisional ranks

Use synthetic rankings in both editions. Keep at least 300 ms between request starts, three requests in flight at most, one committed world start per hour and a maximum of two verification reads, or three with **Villages** enabled.

- Start with an older complete ranking. Return the same missing rank at 2,125 in resource plunder and 2,675 in village plunder on both readings. Omit a previously positive scavenging record for a player who remains listed. Exhaust verification before the short terminal pages at offset 3,825. Keep only safe readings from the final pages. Confirm a partial result and no overwrite of the complete snapshot. Test a genuine end and a mechanical Next link. Reject duplicate players, broken boundaries and inconsistent ranks or scores.
- After the incomplete collection and after reopening, show the newer partial result. Repeat with newer Quick statistics tied to the older Full, a failed Quick fallback, a failed partial save and only a partial result. Confirm that switching views is local, the appropriate record dates remain visible and an equally recent or newer matching Full retires the partial result. Check the other village-count setting separately.
- Use totals 900, 900 and 600 and an incomplete total of at least 950. Check provisional ranks 1, 1 and 3, one unranked row and coverage of 3 out of 4 listed players (75%). Test a known zero, unknown resource scores, an absent village count and coverage at both extremes. Check sorting, filtering, favorites and pagination. Never count an incomplete sum as a verified total.
- Keep leader percentages, history, graphs, comparisons and world-rank changes out of the partial view. Return to the complete ranking and verify its original records, ranks, comparison selections and available historical data. Confirm that only the matching saved Full can supply the Quick roster.

The offline v0.15.0 replay in both editions used a synthetic prior roster of 4,071 players, 3,440 scavenging rows and two rankings ending at position 3,840. Player 441 disappeared from scavenging. The two plunder rankings omitted positions 2,125 and 2,675 respectively. Both editions kept 3,838 verified totals out of 3,840 listed players (99.95%) with three shared rechecks. These counts describe the fixture only.

Also verify that an open tab sees a saved partial when no Quick follows. A manual choice of the complete ranking should survive a later Quick until a new partial arrives. Switch to an empty village-count setting and finish a Full there. The new Full should be visible immediately, with the old partial preserved under the other setting.
