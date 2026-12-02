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
Ranking reads are same-origin. The optional hosted automatic quickbar route and explicit panel Update action additionally resolve the fixed public GitHub release ref and load immutable code from jsDelivr; lookup sends no credentials, game/account context or referrer. Pins and pasted code perform no update lookup until the user presses Update. The running version is visible beside that button, with inline already-latest, success and failure feedback. Updates replace only idle panels and preserve the previous panel on failure. The release pointer advances only after CI and immutable byte verification. No automatic reload or response to account events occurs. Failures or cancellation prevent publishing a partial ranking. The script is readable and configuration does not require code edits.

Original game HTML is private development input and excluded from version control. Test data uses synthetic records. No Script Library approval is claimed.

## Sources checked 2026-12-02
- https://www.tribalwars.net/en-dk/page/rules
- https://support.innogames.com/kb/TribalWars/en_DK/6023

The complete submission guidelines are available inside Beta zz1 and were not accessed in this build.

## Current loading limits
Bounded page-count discovery probes are subject to the same controls as collection requests. Valid discovered pages are reused. Unknown totals are explicitly labeled, and collection follows actual next links even when observed totals change. In-game selectors choose a maximum of 3/6/18/32/64 concurrent fetch/body slots (32 initially selected unless remembered), and a global minimum request-start interval of 25/50/100/300 ms (50 ms initially selected unless remembered). Settings are captured and locked during each job. Verified pagination permits a bounded per-category window: at most six pages for caps up to 18, or the cap divided by selected source count rounded up for 32/64, always limited by the global cap. This wider window permits three categories to use 18 slots; native row consumption remains ordered. Personal reads and cross-job handoffs use the interval; Today has only three source reads. Response and parsing time count toward the interval. Ranking helper defaults remain three slots and 300 ms; its hard ceiling is 64. Individual requests time out after 20 seconds; collection stops after 10,000 pages per category (at most 30,090 logical ranking requests per run, including discovery; bounded recovery permits at most three actual attempts each). These are implementation bounds, not team-approved limits. Output defaults to 25 players per page, selectable as 25, 50, 100 or 250. Direct page jumps and output page-size changes operate locally without additional ranking requests. Repeated player IDs across pages stop loading rather than presenting an inaccurate ranking.

## Local cache and progressive display
Complete snapshots are stored locally in browser IndexedDB, keyed and validated by world/origin. Only public ranking fields are stored; hrefs and village/sitter/session data are excluded. Restored links use the current game context. No automatic refresh runs: the user presses Refresh. A prior complete view stays visible while fetching and survives failed/cancelled refreshes. First uncached loads may show clearly provisional previews with no final rank/percentage and pending rather than assumed-zero components. Preview data is never saved as complete. These UI/cache operations add no external service requests.


## Parallel sources and optional villages
Village counts default on. The source categories may run concurrently, sharing the selected global minimum between actual request starts and selected cap of 3/6/18/32/64 active requests. Errors/cancellation abort and drain sibling/queued work. The opt-in 25/50 ms and 32/64-request trials increase possible traffic and simultaneous work compared with the previous 300 ms/three-request settings and needs explicit performance review by the game team; neither rate nor cap asserts an allowed limit. Resource-only snapshots are separate and village values are explicitly Not loaded.
