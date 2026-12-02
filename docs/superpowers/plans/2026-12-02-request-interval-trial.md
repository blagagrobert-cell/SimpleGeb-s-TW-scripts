# Request interval trial

**Goal:** Try the user-authorized 100 ms interval with an unchanged maximum of three requests, retain a 300 ms comparison option, and compare equal offline workloads.

**Baseline:** Automatic distribution branch codex/combined-records at 56663b32e0d1a14eb5ff4b64f6f2db7cb59d1945. No browser or live account test is needed for implementation.

## Constraints
- In-game request interval selector: 100 ms trial selected initially, with 300 ms available for comparison. No claim that either rate is approved by InnoGames.
- Capture the selection for each operation and disable changes during either world or personal loading.
- Apply the captured interval to full ranking requests, personal reads, missing-village supplementation and handoff pacing. Keep the three-body cap and all ordered traversal/cancellation/cache guarantees.
- Preserve helper API defaults at 300 ms for existing callers; the UI explicitly selects its trial interval.
- Changing the selection must not fetch or invalidate data. Keep automatic launcher updates unchanged.

## Tasks
- [x] Implement selector, run capture and every delay/handoff path; verify actual starts at both settings and unchanged limits/lifecycle.
- [x] Benchmark actual loaders at 100 vs 300 ms on identical synthetic 405-request rankings and three personal reads; assert equal results/request counts and cap/pace.
- [x] Independently review runtime/benchmarks and update documentation/version to 0.9.2. Review found no actionable issues; 35 scoped checks passed.
- [x] Prepare publication through the existing automatic CDN channel without changing saved quickbar URLs.
- Delivery gate: monitor tests and CDN byte verification on the final head; do not merge.
