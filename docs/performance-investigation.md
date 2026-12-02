# Loading performance investigation — 2026-12-02

The reported active-tab runs took 164.4 seconds without village counts and 250.1 seconds with them. Those are different workloads. They do not establish which version introduced a regression, and the extra live waiting time has not been reproduced offline.

## Evidence

- v0.5 and v0.7 use the same minimum 300 ms between request starts. v0.7's preview seed pages are reused, rather than fetched twice. A synthetic native-layout world with 112 + 145 + 145 source pages produces 405 actual requests in both versions, including three boundary probes. The current parallel loader has the same request count.
- Cached Refresh does not run growing previews. It keeps the saved complete table visible instead. A slow cached Refresh cannot be explained by repeated preview rendering.
- Native Chromium tests with 3,684 synthetic players, 342 tribes and 37 growing previews measured about 0.15 seconds for merging and 0.58 seconds for current-version UI work at 25 rows. At 250 rows, UI work was about 3.11 seconds. These are local CPU measurements, not live loading times.
- A separate native Chromium test parsed a representative private saved page of about 143 KB, without publishing that page. Thirty measured iterations averaged 4.81 ms for DOMParser and 1.92 ms for record extraction. Extrapolating to 405 pages gives about 2.7 seconds of parsing on this machine; other devices and page layouts can differ.
- Reusing the numeric-ID collator reduced 37 growing merges from 140–198 ms to 33–53 ms. Reusing percentage/date formatting reduced 20 navigations at 250 rows from 1,876–2,100 ms to 1,667–1,712 ms in repeated native Chromium runs. Default 25-row rendering showed no consistent improvement. These improve browsing responsiveness modestly; they do not establish a fix for a minute-scale network slowdown.

The evidence does not justify attributing the live slowdown to caching or previews. Page response latency, source traversal and browser work need to be measured during the same live run. Request pacing remains unchanged. For 405 requests, the minimum start-spacing budget alone is about 121 seconds; overlapping requests does not remove that floor.

## Measuring a live run

Install the latest pinned README launcher and reload the game. Use Refresh with the desired village-count setting, then expand **Loading details**. It reports actual request count, average response duration including the response body, maximum requests in flight, page parsing, merging, previews, table updates and cache saving.

Response durations overlap when requests run concurrently. Their average and the processing totals are not separate wall-clock phases and must not be added together. Table-update timing measures synchronous preparation/rendering, not every later browser paint or garbage-collection pause. The completion timer remains the total elapsed time, including cache saving.

Details describe the current run, including failed/cancelled runs. They reset on the next run and are not saved with ranking snapshots. Restoring a saved world snapshot makes no ranking requests and has no fresh load report. These diagnostics contain counts and durations, with no account URLs or tokens.
