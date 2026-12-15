# Combined daily records v0.10.20

I’m Simple Geb, the author of Combined daily records. Please review this standalone Library file. The panel displays **Made by Simple Geb** beside the version. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `16bc2406f47a5716022c6d07e6424d406e636c49` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `b95cda45b8d7f7e36bedf5daec019f2a4bf327b249d80b028f4c468e699df730` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The dates may differ. Tribe totals sum listed contributors. Players can inspect record dates, compare saved readings, view personal Today scores and filter by player, tribe, continent or distance. Village counts, points and opponents defeated do not affect the combined ranking. No Premium dependency is intended.

## Requests

The Library file makes requests only after player action and only to the current game origin. It has no external loader, updater, game polling or telemetry. Opening the panel restores local data. The player confirms each world collection and its hourly cost.

| User action | Reads |
| --- | --- |
| Load rankings or Full Refresh | Both complete resource rankings, optionally villages plundered, and up to six public exports. First pages supply personal scores where possible. With village counts off, one extra personal village page may be needed. |
| Quick Refresh | Six exports for a saved roster. All downloads must validate and at least one score must match. Players, tribes and resource ranks keep their full collection time. |
| Map refresh | Only the village export for continent and distance filters. |
| Refresh today | Up to three personal category pages, checked against the server day. |

The five statistics files are `/map/player.txt`, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt`. The last supplies the published total. The map uses `/map/village.txt`. Each file is requested at most once per collection. A server pause stops further exports. The map is saved separately. While distance filtering is active, the panel checks the active village locally and recalculates from cached positions.

Both editions share one world collection start per hour per origin across tabs and village-count settings. Declining, cancelling or timing out before the start commits leaves the allowance available. A committed start counts after cancellation or failure. Removing the panel stops unfinished work. The countdown never triggers requests. An upgrade checks local rankings and the map once. A failed check blocks collection until a local retry succeeds.

The proposed default is 50 ms between starts with up to 32 simultaneous requests including open bodies. Settings offer intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each category permits up to 10,000 pages and 30 count probes, or up to 30,090 logical ranking reads across three categories. Ranking and Today reads permit up to three attempts each, with up to nine attempts for Today alone. Transient errors use one- and two-second backoff. Server Retry-After delays over 60 seconds stop recovery. The 20-second attempt deadline includes cleanup of rejected responses. Stalled cleanup stops retries and preserves the original error.

## Data and review

The script rejects partial HTTP responses, including an empty Content-Range header on public exports. It checks for hidden digits, mixed thousands separators and numbers split across lines. A full result must include every player seen during count probes. Incomplete rankings cannot replace the last complete snapshot.

Full Refresh waits for local restoration. When only the other **Villages** setting has data, the panel can display it without changing the saved preference. Quick Refresh checks the selected mode and current saved roster before starting the hour.

IndexedDB stores the two latest complete rankings and compact history per world and mode. Retention considers each public score separately within 31 days and a 256-reading limit. Records and statistics have separate collection dates. The default compares full readings. After Quick Refresh, statistics compare with the latest full reading. Comparisons over 24 hours, 7 days or 30 days use the nearest eligible reading at or before each target, up to 24 hours earlier. Statistics need a matching player and score category. Zero counts.

Settings shows estimated ranking storage and the last world refresh attempt. Both editions share one best-effort attempt summary per game origin in `localStorage`. It includes time, operation, progress or outcome and safe reason codes. It excludes raw responses, player data, URLs and account details. Same-world tabs can coordinate public updates through BroadcastChannel. Confirmed cleanup preserves the current ranking, associated Quick scores, other mode, map, Today and cooldown. A subsequent full save can still compare with the ranking it replaced.

A separate map cache holds public player IDs, memberships, village coordinates grouped by owner and the collection time. Both editions share one `localStorage` entry for the latest complete Today row per game origin, world and player. Only the matching server day can be restored. The script skips saving and restoring during account sitting or when identity is missing. Personal scores stay outside public history and tab notifications. The script uses the existing same-origin session without accessing cookie APIs.

A category change requires a new native score. Separate page values cannot form a full Today row. A failed or cancelled read can restore valid same-day values from memory with their original age. A detected player, world or sitter change invalidates the previous score, clears personal markers and disables jumping to the current player or tribe until reload.

The enclosed evidence covers offline checks only. Please advise on permitted testing and market conditions. Please confirm whether the proposed request rate, concurrency, volume, batching, retries, personal reads, exports, session use and local storage meet your requirements.
