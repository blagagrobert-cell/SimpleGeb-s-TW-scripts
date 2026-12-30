# Combined daily records v0.10.19

I’m Simple Geb, the author of Combined daily records. The panel header displays **Made by Simple Geb** beside the version. Please review the standalone Library file identified below. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `96a77cbc226c3e831658733b41e97182c00beb88` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `fea02fd122c2c654af339b5b70131ccfae3cf523cde697c0ff7ef48b4067b619` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The two dates can differ. Tribe totals sum listed contributors. Players can compare saved observations, inspect record dates, check their personal Today scores and filter by player, tribe, continent or distance from their active village. Village counts, points and opponents-defeated scores do not affect the combined ranking. No Premium dependency is intended.

The completed ranking must include every player identified on pages used to estimate the page count, including pages with tied ranks or unfamiliar navigation. A missing player stops the load before it can replace the last complete ranking. Ranking and Today reads reject partial HTTP responses. The script checks for hidden digits in ranking positions and scores. On live pages it can also check computed styles.

## Requests

The standalone Library file makes game requests only after user action and only to the current game origin. It contains no external loader, updater, polling or telemetry. Opening the panel restores local data without game requests. Before each world collection, the player confirms its scope and the one-hour limit. Declining leaves the allowance available.

| User action | Reads |
| --- | --- |
| Load rankings or Full Refresh | Both complete native resource rankings, optionally villages plundered, and up to six public exports. First pages are reused for personal scores where possible. If village counts are disabled, one extra personal village page may be needed. |
| Quick Refresh | Six public exports only. The script checks the selected village-count setting and saved roster before starting the hour. The player list, tribes and resource ranks keep their full collection time. |
| Map refresh | Only the village export for continent and distance filters. |
| Refresh today | Up to three personal category pages, checked against the game’s server day. |

The five public statistics files are `/map/player.txt`, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt`. The last file supplies the published total. The village map comes from `/map/village.txt`. Each file is requested at most once per collection. No per-player reads or automatic export retries are used. Quick Refresh validates all six downloads and the saved roster before committing statistics. The map is saved separately. A filter reset when a continent disappears is distinct from a map save failure. A server pause during an export stops the remaining downloads.

Both editions share one world collection start per hour per origin in the browser, across tabs, ranking modes, reloads, full, quick and map-only refreshes. Cancellation or timeout aborts a pending start in IndexedDB. Removing the panel stops unfinished work. A committed start still counts after cancellation or failure. On upgrade, the script rechecks recent local rankings and map data once. A failed storage lookup blocks world collection until the local check succeeds. The countdown never starts a collection. The separate personal Refresh today action remains available.

The proposed default is 50 ms between request starts with up to 32 simultaneous requests including open response bodies. The panel offers intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each ranking has a limit of 10,000 pages and 30 discovery probes, allowing up to 30,090 logical ranking reads across three rankings. Ranking and Today reads permit up to three attempts each. Requests time out after 20 seconds. Transient errors use one- and two-second backoff, respect Retry-After and stop when the server asks for more than 60 seconds. Today alone permits up to nine attempts.

## Data and review

Both editions share one best-effort `localStorage` entry per game origin for the last full, quick or map refresh. **Settings** shows the time, operation, last step or result and safe reason codes, including HTTP status when available. A cached ranking also flags a failure or missing result on reopening. The entry excludes raw responses, player data, URLs and account details. Restoring it sends no requests.

The panel tracks the ages of records, statistics, the map and Today separately. **Record information** lists coverage for each of the five public scores and shows the record and statistics dates available for each comparison. The default compares full rankings. After Quick Refresh, the latest full ranking serves as the statistics reference only when scores are comparable. Time-based comparisons cover 24 hours, 7 days and 30 days. For statistics the panel selects the nearest reading at or before the target, up to 24 hours earlier, with a matching player and score category. Zero counts.

IndexedDB stores the two latest complete rankings and a compact 31-day history per world and village-count setting. Older samples are kept around gaps to preserve comparisons. **Settings** shows a reading count and estimated ranking size. After separate confirmation, **Clear older history** removes prior comparisons only for the selected world and mode. The current full ranking, map, personal data and cooldown remain in place. The panel displays the newest retained Quick scores for that ranking, even when another tab saved them.

A separate map cache stores public player IDs, memberships, compact village coordinates by owner and the collection time. It excludes village names, village IDs and private context. Settings stay local. Same-world tabs can coordinate public updates through BroadcastChannel. Updates can reach the displayed ranking when the selected setting has no data. The open panel keeps newer unsaved rankings in memory when switching settings. Tabs receiving a cleanup notice drop the affected comparisons even if reading storage fails.

Both editions share one `localStorage` entry for the latest successful complete Today reading per game origin, world and player. The script skips saving and restoring this entry on account-sitting URLs and if the player ID is unavailable. If the current server day cannot be verified or differs from the saved day, the script skips the saved row. The entry excludes names, URLs, sitter details and credentials. Personal scores stay outside public history and tab notifications. The script uses the existing authenticated session through same-origin requests and does not access cookie APIs.

The native score already visible at launch leaves a restored row unchanged. A validated same-day change can update the displayed category after a refresh, including on cancellation. A temporary placeholder can clear even after opening. The current document remembers the last native category, score and time. Relaunching cannot give an unchanged score a new time or reassign it merely because the selection changed. Hidden or unsupported score markup remains invalid. A detected change of player, world or account-sitting status clears the personal display until reload. Only complete personal reads enter storage. The script compares the server day and the time of each category before replacing a previous reading.

The enclosed evidence covers offline tests only. Please advise on permitted testing scope and market conditions. Please confirm whether the proposed request rate, concurrency, volume, batching, retries, personal reads, six exports in a collection, session use and local storage meet your requirements.
