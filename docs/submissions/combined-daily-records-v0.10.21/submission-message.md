# Combined daily records v0.10.21

I’m Simple Geb, the author of Combined daily records. Please review this standalone Library file. The panel displays **Made by Simple Geb** beside the version. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `3fb083af348570c0cf457e68326db40a3a693ecf` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `28befa45642986a233ea69fff894211bfd2f315eb2684e07c20de4960df73191` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The dates may differ. Tribe totals sum listed contributors. Players can inspect record dates, compare saved readings, view personal Today scores and filter by player, tribe, continent or distance. Village counts, points and opponents defeated do not affect the combined ranking. No Premium dependency is intended.

## Requests

The Library file makes requests only after player action and only to the current game origin. It has no external loader, updater, game polling or telemetry. Opening the panel restores local data. The player confirms each world collection and its hourly cost.

| User action | Reads |
| --- | --- |
| Load rankings or Full Refresh | Both complete resource rankings, optionally villages plundered, and up to six public exports. First pages supply personal scores where possible. With village counts off, one extra personal village page may be needed. |
| Quick Refresh | Six exports for a saved roster. All downloads must validate and at least one score must match. Players, tribes and resource ranks keep their full collection time. |
| Map refresh | Only the village export for continent and distance filters. |
| Refresh today | Up to three personal category pages, checked against the server day. |

The five statistics files are `/map/player.txt`, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt`. The last supplies the published total. The map uses `/map/village.txt`. Each file is requested at most once per collection. A server pause stops further exports. The map is saved separately. While distance filtering is active, the panel checks the active village locally and recalculates from cached positions. With distance off, a village change preserves the current ranking page.

Both editions share one world collection start per hour per origin across tabs and village-count settings. Declining, cancelling or timing out before the start commits leaves the allowance available. A committed start counts after cancellation or failure. Removing the panel stops unfinished work. The countdown never triggers requests. An upgrade checks local rankings and the map once. A failed check blocks collection until a local retry succeeds.

The proposed default is 50 ms between starts with up to 32 simultaneous requests including open bodies. Settings offer intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each category permits up to 10,000 pages and 30 count probes, or up to 30,090 logical ranking reads across three categories. Ranking and Today reads permit up to three attempts each, with up to nine attempts for Today alone. Transient errors use one- and two-second backoff. Server Retry-After delays over 60 seconds stop recovery. The 20-second attempt deadline includes cleanup of rejected responses. Stalled cleanup stops retries and preserves the original error.

Valid Retry-After delays in seconds or HTTP dates also pause new actions, including Refresh today. This countdown is separate from the hourly allowance. Both editions share just the expiry timestamp in the current origin’s `sg-combined-records:retry-after:v1` localStorage entry. If storage is unavailable, the current page retains the pause. Expiry never initiates a request.

## Data and review

The script rejects partial HTTP responses, including an empty Content-Range header on public exports. The script requires a closing table tag before accepting an empty ranking, even during page-count discovery. It checks for hidden digits, mixed thousands separators and numbers split across lines. A full result must include every player seen during count probes. Incomplete rankings cannot replace the last complete snapshot.

Full Refresh waits for local restoration. When only the other **Villages** setting has data, the panel can display it without changing the saved preference. Quick Refresh checks the selected mode and current saved roster before starting the hour. Returning to the tab retries a failed local lookup without sending game requests. An older collection finishing late cannot overwrite newer saved data. When cancellation arrives just after a save, the panel reports the saved result and skips remaining map work.

IndexedDB stores the two latest complete rankings and compact history per world and mode. Retention considers each public score separately within 31 days and a 256-reading limit. Records and statistics have separate collection dates. The default compares full readings. After Quick Refresh, statistics compare with the latest full reading. Comparisons over 24 hours, 7 days or 30 days use the nearest eligible reading at or before each target, up to 24 hours earlier. Statistics need a matching player and score category. Zero counts.

Settings shows estimated ranking storage and the last world refresh attempt. Both editions share one best-effort attempt summary per game origin in `localStorage`. It includes time, operation, progress or outcome and safe reason codes. It excludes raw responses, player data, URLs and account details. Same-world tabs can coordinate public updates through BroadcastChannel. Confirmed cleanup preserves the current ranking, associated Quick scores, other mode, map, Today and cooldown. A subsequent full save can still compare with the ranking it replaced. Supported tabs still receive the cleanup notice if the initiating panel closes during deletion. When a full save fails, the player can clear older saved comparisons while keeping the newer unsaved ranking on screen.

A separate map cache holds public player IDs, memberships, village coordinates grouped by owner and the collection time. Both editions share one `localStorage` entry for the latest complete Today row per game origin, world and player. Only the matching server day can be restored. The script skips saving and restoring during account sitting or when identity is missing. Personal scores stay outside public history and tab notifications. The script uses the existing same-origin session without accessing cookie APIs.

The panel identifies the account associated with a native score even if it starts as a placeholder. A category change requires a new number. During a refresh, the latest eligible change in each category can update a complete row on screen. Separate page values cannot form a full Today row. A failed or cancelled read can restore valid same-day values from memory with their original age.

Profile links follow the active village. The highlight and tribe jump track changes to the current player’s tribe. A detected player, world or sitter change invalidates the previous native score, clears personal markers and disables profile links and jumps until reload.

The enclosed evidence covers offline checks only. Please advise on permitted testing and market conditions. Please confirm whether the proposed request rate, concurrency, volume, batching, retries, personal reads, exports, session use and local storage meet your requirements.
