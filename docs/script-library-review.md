# Script Library review notes

## Candidate
Combined daily records, version 0.8.0. Source: scripts/combined-records.js.

## Function
Reads the complete native in-a-day scavenging and resource-plunder rankings on the current world, matches player IDs and ranks their resource sum. It also reads the villages-plundered ranking for a separate, dated count beside the resource-plunder record. Each component is a personal best from potentially different dates. It performs no game actions.

## Review questions
- Confirm that reading multiple ranking pages after one explicit Load click is accepted under the market rules and Beta zz1 submission requirements.
- Confirm appropriate request spacing and pagination bounds; the public EN rules do not provide a numeric allowed request rate.
- Confirm the approved route for live compatibility testing before distribution.

## Security and operation
No third-party requests or external runtime dependencies. Requests are same-origin ranking reads. No automatic reload or response to account events. Failures or cancellation prevent publishing a partial ranking. The script is readable and configuration does not require code edits.

Original game HTML is private development input and excluded from version control. Test data uses synthetic records. No Script Library approval is claimed.

## Sources checked 2026-12-02
- https://www.tribalwars.net/en-dk/page/rules
- https://support.innogames.com/kb/TribalWars/en_DK/6023

The complete submission guidelines are available inside Beta zz1 and were not accessed in this build.

## Current loading limits
Bounded page-count discovery probes are subject to the same controls as collection requests. Valid discovered pages are reused. Unknown totals are explicitly labeled, and collection follows actual next links even when observed totals change. The current implementation uses up to three concurrent source requests with sequential pagination per category, keeps at least 300 ms between request starts, counting prior response and parsing time toward the interval, aborts an individual request after 20 seconds, and stops after 10,000 pages per category (at most 30,090 ranking requests per run, including up to 30 additional discovery requests per category). These are implementation bounds, not team-approved limits. Output defaults to 25 players per page, selectable as 25, 50, 100 or 250. Direct page jumps and output page-size changes operate locally without additional ranking requests. Repeated player IDs across pages stop loading rather than presenting an inaccurate ranking.

## Local cache and progressive display
Complete snapshots are stored locally in browser IndexedDB, keyed and validated by world/origin. Only public ranking fields are stored; hrefs and village/sitter/session data are excluded. Restored links use the current game context. No automatic refresh runs: the user presses Refresh. A prior complete view stays visible while fetching and survives failed/cancelled refreshes. First uncached loads may show clearly provisional previews with no final rank/percentage and pending rather than assumed-zero components. Preview data is never saved as complete. These UI/cache operations add no external service requests.


## Parallel sources and optional villages
Village counts default on. The source categories may run concurrently, sharing a global 300 ms minimum between actual request starts. Errors/cancellation abort and drain sibling/queued work. This changes simultaneous server work and needs explicit performance review by the game team; the timing value is an implementation bound, not an assertion of an allowed rate. Resource-only snapshots are separate and village values are explicitly Not loaded.
