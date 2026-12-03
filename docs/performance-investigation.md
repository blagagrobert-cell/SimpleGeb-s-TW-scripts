# Loading performance investigation — 2026-12-02

The reported active-tab runs took 164.4 seconds without village counts and 250.1 seconds with them. Those are different workloads. They do not establish which version introduced a regression, and the extra live waiting time has not been reproduced offline.

## Evidence

- v0.5 and v0.7 use the same minimum 300 ms between request starts. v0.7's preview seed pages are reused, rather than fetched twice. A synthetic native-layout world with 112 + 145 + 145 source pages produces 405 actual requests in both versions, including three boundary probes. The current parallel loader has the same request count.
- Cached Refresh does not run growing previews. It keeps the saved complete table visible instead. A slow cached Refresh cannot be explained by repeated preview rendering.
- Native Chromium tests with 3,684 synthetic players, 342 tribes and 37 growing previews measured about 0.15 seconds for merging and 0.58 seconds for current-version UI work at 25 rows. At 250 rows, UI work was about 3.11 seconds. These are local CPU measurements, not live loading times.
- A separate native Chromium test parsed a representative private saved page of about 143 KB, without publishing that page. Thirty measured iterations averaged 4.81 ms for DOMParser and 1.92 ms for record extraction. Extrapolating to 405 pages gives about 2.7 seconds of parsing on this machine; other devices and page layouts can differ.
- Reusing the numeric-ID collator reduced 37 growing merges from 140–198 ms to 33–53 ms. Reusing percentage/date formatting reduced 20 navigations at 250 rows from 1,876–2,100 ms to 1,667–1,712 ms in repeated native Chromium runs. Default 25-row rendering showed no consistent improvement. These improve browsing responsiveness modestly; they do not establish a fix for a minute-scale network slowdown.

The evidence does not justify attributing the live slowdown to caching or previews. Page response latency, source traversal and browser work need to be measured during the same live run. Request pacing remains unchanged. For 405 requests, the minimum start-spacing budget alone is about 121 seconds; overlapping requests does not remove that floor.

No live response-time breakdown was collected during this investigation. The overall completion timer includes cache saving; the measured formatting gains do not establish a fix for the reported live slowdown.

## Shared-pool comparison for v0.9.0

The next loader uses a global three-request pool with a bounded window of verified pages. Each category starts collection after its own discovery, and responses are consumed through the native pagination chain in order. The global 300 ms start interval is unchanged.

An offline event-clock benchmark compares v0.8.3 with the pooled loader. The representative synthetic world has 112 + 145 + 145 source pages, including three additional boundary probes for 405 requests. It uses fixed response delays, no HTTP requests and no simulated CPU cost. Every scenario checks identical complete output hashes, no duplicate requests, at most three active requests and the same minimum start interval.

| Simulated response delay | v0.8.3 elapsed | Pooled elapsed |
| --- | ---: | ---: |
| 120 ms | 121.32 s | 121.32 s |
| 900 ms | 132.60 s | 122.10 s |
| 1,500 ms | 220.20 s | 203.10 s |

These are deterministic scheduling comparisons, not live speed guarantees. Gains are larger when source lengths are uneven and spare slots would otherwise sit idle. Fast responses already reach the pacing floor. Real server serialization, changing rankings, browser work and network behavior can change the result.

Reproduce from the repository root:

```sh
git show 268c4c9:scripts/combined-records.js > /tmp/combined-records-v083.cjs
node tools/benchmark-loading.cjs /tmp/combined-records-v083.cjs
```

The benchmark also includes an uneven 1 + 40 + 145-page dataset. Correctness tests separately cover delayed response bodies, reversed response order, count changes, malformed pages and cancelled/failed lookahead. A newly observed native next link into a previously empty probe boundary is verified again; this may add a boundary request on worlds that retain mechanical next links.

## Personal Today reads in v0.9.1

The three independent personal-category reads now overlap, with the same 300 ms minimum start interval and maximum three active response bodies. Personal-only jobs still do not overlap full world loading. Missing-component supplementation still requests only the missing category.

The offline event-clock benchmark compares the actual v0.9.0 serial reader with the updated reader, checking equal values and request counts:

| Simulated response delay | Serial Today | Parallel Today |
| --- | ---: | ---: |
| 120 ms | 720 ms | 720 ms |
| 900 ms | 2,700 ms | 1,500 ms |
| 1,500 ms | 4,500 ms | 2,100 ms |

These gains apply to startup/personal refresh, not the full-world collection. No live timing guarantee is claimed. Separate tests verify failure/timeout/cancellation drainage, original-error preservation, deferred bodies and unchanged pacing.

```sh
git show 2105086:scripts/combined-records.js > /tmp/combined-records-v090.cjs
node tools/benchmark-today.cjs /tmp/combined-records-v090.cjs
```

## Request interval trial in v0.9.2

The panel defaults to a user-requested 100 ms trial, with the previous 300 ms interval selectable for comparison. Both settings retain the same maximum of three active requests, including response bodies. This is a timing change, not a reduction in source coverage or a claim of game-team approval. Helper API defaults remain at 300 ms.

The offline event-clock benchmark runs the actual loaders at both intervals. The synthetic ranking contains 112 + 145 + 145 source pages and three additional discovery requests: 405 requests in total, producing 3,625 players. Headers resolve immediately and each body holds its slot for the simulated delay. No HTTP, browser execution or CPU/rendering cost is included.

| Simulated response-body delay | Ranking at 300 ms | Ranking at 100 ms | Today at 300 ms | Today at 100 ms |
| --- | ---: | ---: | ---: | ---: |
| 120 ms | 121.32 s | 40.52 s | 0.72 s | 0.32 s |
| 600 ms | 121.80 s | 81.20 s | 1.20 s | 0.80 s |
| 900 ms | 122.10 s | 121.70 s | 1.50 s | 1.10 s |
| 1,500 ms | 203.10 s | 202.70 s | 2.10 s | 1.70 s |

Every paired scenario asserts equal complete-output hashes and request counts (405 ranking, three Today), no duplicate source requests, actual start spacing at least the selected interval, at most three active bodies, and no active work remaining at settlement. Lowering the interval helps most when start spacing is the bottleneck. Slow responses can keep all three slots occupied, leaving little gain. These figures are deterministic scheduling comparisons, not live speed guarantees.

```sh
node tools/benchmark-interval.cjs
```

For a live comparison, use full Refresh at 300 ms and then at 100 ms on the same world with the same village-count setting. The completion line records the elapsed time and captured interval. Cached startup is not comparable to a fresh load, and server conditions or changing source sizes can affect the result. No live account performance measurement was collected for this release.

## Concurrent request trial in v0.9.3

Following the interval trial, the user requested six and then 18 maximum requests. The panel now initially selects 18, retaining six and three for comparison. The helper's default remains three, and its hard ceiling is 18. Verified per-category windows are bounded to at most six pages including the current page, also limited by the selected global cap. This lets three regular categories occupy 18 slots without making unverified pagination speculative. Two remaining categories can occupy at most 12 and a lone category at most six. Native links still govern ordered consumption and complete traversal.

The expanded benchmark compares all three caps on the same source, at 100 and 300 ms intervals and five response-body delays: 30 complete ranking runs. Each run retains 405 requests and the same output hash. The benchmark checks selected start spacing, the full-body concurrency cap, no duplicate requests and zero active work at settlement; the 100 ms/2,400 ms case actually occupies 18 slots. Ten personal runs compare both intervals; Today remains only three independent reads.

At a 100 ms interval:

| Simulated response-body delay | Cap 3 | Cap 6 | Cap 18 |
| --- | ---: | ---: | ---: |
| 120 ms | 40.52 s | 40.52 s | 40.52 s |
| 600 ms | 81.20 s | 44.00 s | 44.00 s |
| 900 ms | 121.70 s | 65.90 s | 47.60 s |
| 1,500 ms | 202.70 s | 109.70 s | 57.30 s |
| 2,400 ms | 324.20 s | 175.40 s | 85.10 s |

At 300 ms, six and 18 perform equally through 1,500 ms response delays. At 2,400 ms they take 175.8 and 139.2 seconds respectively. The wider per-category window also slightly improves the cap-six scenario relative to the preliminary six-slot implementation, which retained a three-page window. The table compares all caps with the same final bounded-window algorithm.

These are synthetic scheduling comparisons, without HTTP or CPU/rendering cost. Higher caps cannot overcome the start-spacing floor, do not guarantee live gains and are not claimed to be game-team-approved limits. Compare full Refresh runs on the same world and village mode, holding the interval fixed. Reproduce with `node tools/benchmark-interval.cjs`.
