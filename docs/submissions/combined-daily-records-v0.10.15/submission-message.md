# Combined daily records v0.10.15

I’m Simple Geb, the author of Combined daily records. The panel header displays **Made by Simple Geb** beside the version. Please review the standalone Library file identified below. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `45c713f79bd65444bc8b8d7da5f78950d95c2f8a` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `e375b297d51022aa146cd1d7cfaaa482fece28746bbd84f82262fa4658846c4f` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The two dates can differ. Tribe totals sum listed contributors. Players can compare saved observations, inspect record dates, check their personal Today scores and filter by player, tribe, continent or distance from their active village. Village counts, points and opponents-defeated scores do not affect the combined ranking. No Premium dependency is intended.

## Requests

The standalone Library file makes game requests only after user action and only to the current game origin. It contains no external loader, updater, polling or telemetry. Opening the panel makes no requests. It can restore the latest complete Today row for the same world, player and verified server day. The initial page value leaves the restored row unchanged. A later change to the native score can update that category on screen for the same day without changing the saved reading. Scores from different server days are never combined.

| User action | Reads |
| --- | --- |
| Load rankings or Full Refresh | Both complete native resource rankings, optionally villages plundered, and up to six public exports. First pages are reused for personal scores where possible. If village counts are disabled, one extra personal village page may be needed. |
| Quick Refresh | Six public exports for a saved ranking. No ranking pages. The record roster, tribe assignments and resource ranks retain their full collection time. |
| Map refresh | Only the village export for continent and distance filters. |
| Refresh today | Up to three personal category pages, checked against the game’s server day. |

The five public statistics files are `/map/player.txt`, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt`. The last file supplies the published total. The village map comes from `/map/village.txt`. Each file is requested at most once per collection. No per-player reads or automatic export retries are used. Quick Refresh validates all six downloads and the saved roster before committing statistics. The map is saved separately and a storage failure is reported.

Both editions share one world collection start per hour per origin in the browser, across tabs, ranking modes, reloads, full, quick and map-only refreshes. Failed or cancelled starts count. The countdown never starts a collection. The separate personal Refresh today action remains available.

The proposed default is 50 ms between request starts with up to 32 simultaneous requests including open response bodies. The panel offers intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each ranking has a limit of 10,000 pages and 30 discovery probes, allowing up to 30,090 logical ranking reads across three rankings. Ranking and Today reads permit up to three attempts each. Requests time out after 20 seconds. Transient errors use one- and two-second backoff, respect Retry-After and stop when the server asks for more than 60 seconds. Today alone permits up to nine attempts.

## Data and review

The panel shows separate freshness information for records, statistics, the map and Today. IndexedDB stores the two latest complete rankings and compact public history for up to 31 days per world and village-count setting. The default compares full records with the preceding full snapshot. Quick statistics compare with the latest full snapshot. The 24-hour, 7-day and 30-day choices use each source's latest time and show the actual comparison dates. Missing history stays unavailable.

A separate map cache stores public player IDs, memberships, compact village coordinates by owner and the collection time. It excludes village names, village IDs and private context. Settings stay local. Same-world tabs can coordinate public updates through BroadcastChannel.

Both editions share one `localStorage` entry for the latest successful complete Today reading per game origin, world and player. The script skips saving and restoring this entry on account-sitting URLs and if the player ID is unavailable. If the current server day cannot be verified or differs from the saved day, the script skips the saved row. The entry excludes names, URLs, sitter details and credentials. Personal scores stay outside public history and tab notifications. The script uses the existing authenticated session through same-origin requests and does not access cookie APIs.

The enclosed evidence covers offline tests only. Please advise on permitted testing scope and market conditions. Please confirm whether the proposed request rate, concurrency, volume, batching, retries, personal reads, six exports in a collection, session use and local storage meet your requirements.
