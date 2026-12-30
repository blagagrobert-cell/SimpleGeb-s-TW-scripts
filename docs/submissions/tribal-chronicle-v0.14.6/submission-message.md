# Tribal Chronicle v0.14.6

I’m Simple Geb, the author of Tribal Chronicle. Please review this standalone Library file. The panel displays **Made by Simple Geb** beside the version. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `d683dda60ba06ef3e3a6349395bc413dbf98ffaf` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `49a8e81c8b0d4e1ddfa0490aa7b17cd87c956293fd6e5167b94cf12b83421b86` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The dates may differ. The tribe Records table sums listed contributors. The new Performance table ranks tribes by points from the public roster, including affiliated players absent from the resource ranking. Players can inspect record dates, compare saved readings, view personal Today scores and filter by player, tribe, continent or distance. Village counts, points and opponents defeated do not affect the combined ranking. No Premium dependency is intended.

The Combined percentage stays beside the total. Players can hover, focus or tap plundered and scavenged values for their dates and leader percentages. The Today section keeps the projected total and both resource estimates below the daily scores. Open Details for precise reading times.

The red section bars use a small embedded SVG texture and local styles. The panel uses available side margins for single-line names and adapts to narrow windows without changing the game column. The compact header shows the collection cooldown and data ages. Players can collapse Today and choose visible columns separately for Players, Favorites and the two tribe tables. These display preferences use localStorage per origin, world and edition. Changing them does not read game pages or consume the hourly allowance.

The graph icon before a player's name opens a chart. The first chart shows Points over 24 hours. The panel remembers the selected metric and range across players until it closes. These two choices stay in memory. A single reading is marked as a starting point. The plotted trend begins at the first measured value in the selected range. The overview covers world rank, points, OD statistics and resource and village records. It shows changes over 24 hours, 7 days and 30 days and plots saved values by their actual times. Both the graph and personal performance panel work locally without extra game requests.

The Favorites view shows starred players, using the same distance and ranking filters as Players. Biggest gains orders the listed players by the change over the selected comparison period. Missing comparisons appear last. Compare players draws up to five players on one interactive chart using saved observations. All three controls operate locally without additional game requests. The individual and comparison charts update together when either setting changes. Stars appear before ranks. Both graphs show the gain or loss since the preceding connected point when the user inspects a reading. Sorting Tribes preserves the selected Biggest gains metric.

Tribe performance shows point and OD changes for each tribe and for the members present at both observations. It reports the per-member average, membership changes and known coverage. Earlier records can provide limited comparisons for listed players only. Village counts come from the player export. Matched maps can show changes in ownership of locations, which can include membership changes and cannot establish conquests.

## Requests

The Library file makes requests only after player action and only to the current game origin. It has no external loader, updater, game polling or telemetry. Launch it on **Rankings → In a day** to restore local data without a game request. From another game screen, the script navigates there and stops. The player launches it again to open the panel. The player confirms each world collection and its hourly cost.

| User action | Reads |
| --- | --- |
| Load rankings or Full Refresh | Both complete resource rankings, optionally villages plundered, and up to six public exports. First pages supply personal scores where possible. With village counts off, one extra personal village page may be needed. |
| Quick Refresh | Six exports for a saved roster. All downloads must validate and at least one score must match. Tribe performance updates independently of the resource ranking, which keeps its full collection time and membership. |
| Map refresh | Only the village export for continent and distance filters. |
| Refresh today | Up to three first ranking pages for personal scores, checked against the server day. Available during the world cooldown. |

The five statistics files are `/map/player.txt`, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt`. The last supplies the published total. The map uses `/map/village.txt`. Each file is requested at most once per collection. A server pause stops further exports. A detected login or verification page on a ranking or Today read stops the collection, including on the extra village page. HTTP 401 and 403 stop further requests even on optional score exports. The map is saved separately. During a full collection the ranking becomes available before the map. The main status shows map progress until the download and local save finish. It reports map failures and cancellations separately. A later successful map-only retry clears the previous map warning without replacing the ranking or changing comparison history. While distance filtering is active, the panel checks the active village locally and recalculates from cached positions, including after a failed map refresh. Search and column filters that match the same players produce the same distance ranks. The Rank filter then selects positions. With distance off, a village change preserves the current ranking page.

Both editions share one world collection start per hour per origin across tabs and village-count settings. Declining, cancelling or timing out before the start commits leaves the allowance available. A committed start counts after cancellation or failure. Removing the panel stops unfinished work. The countdown never triggers requests. An upgrade checks local rankings and the map once. A failed check blocks collection until a local retry succeeds.

Both editions require at least 300 ms between game request starts with up to three simultaneous requests including open response bodies. Spacing is measured at the actual request start after local storage checks. Settings displays these fixed limits. Saved speed choices cannot change them.

Please confirm whether **Refresh today** may stay independent of the hourly world allowance. The first pages also contain public rankings. A personal refresh extracts the player's own scores and leaves the world snapshot and its cooldown unchanged. Updating a score already visible on the current page requires no new request.

If a short ranking page leads to a page with more players, the script can read the short page again once within the same confirmed collection. Each category allows at most one such request, with no retry. The full replacement must contain the original player IDs and lead to the same next page. If the gap remains, the script keeps the previous complete snapshot. Please confirm whether this extra verification is permitted.

Each category permits up to 10,000 pages, 30 count probes and one short-page recheck, or up to 30,093 logical ranking reads across three categories. Other ranking and Today reads permit up to three attempts each, with up to nine attempts for Today alone. Transient errors use one- and two-second backoff. Server Retry-After delays over 60 seconds stop recovery. The 20-second attempt deadline includes cleanup of rejected responses. Stalled cleanup stops retries and preserves the original error.

Valid Retry-After delays in seconds or HTTP dates also pause new actions, including Refresh today. HTTP dates use the response’s valid Date header when available. This countdown is separate from the hourly allowance. A pause can stop an hourly start while the transaction is still abortable. Committed starts count. Both editions share just the expiry timestamp in the current origin’s `sg-combined-records:retry-after:v1` localStorage entry. If storage is unavailable, the current page retains the pause. Expiry never initiates a request.

## Data and review

The script rejects partial HTTP responses, including an empty Content-Range header on public exports. The response must include the closing ranking table tag. Pages with records also need complete pagination markup, including during page-count discovery. It checks for hidden digits, mixed thousands separators and numbers split across lines. A full result must include every player seen during count probes. Incomplete rankings cannot replace the last complete snapshot.

Full Refresh waits for local restoration. When only the other **Villages** setting has data, the panel can display it without changing the saved preference. Quick Refresh checks the selected mode and current saved roster before starting the hour. Returning to the tab retries a failed local lookup without sending game requests. An older collection finishing late cannot overwrite newer saved data. When cancellation arrives just after a save, the panel reports the saved result and skips remaining map work. Reopening during a save can show its eventual outcome on the same page. A failed-save warning applies only to the displayed result.

IndexedDB stores the two latest complete rankings and compact history per world and mode. Retention considers each public score separately within 31 days and a 256-reading limit. Records and statistics have separate collection dates. The default compares full readings and can use a newer unsaved reference for the same mode while the panel stays open. After Quick Refresh, statistics compare with the latest full reading. Comparisons over 24 hours, 7 days or 30 days use the nearest readable, eligible observation at or before each target, up to 24 hours earlier. Statistics need a matching player and score category. Zero counts.

Settings shows estimated ranking storage and the last world refresh attempt. Both editions share one best-effort attempt summary per game origin in `localStorage`. It includes time, operation, progress or outcome and safe reason codes. For an unsaved full ranking it also records the village-count setting to identify the affected mode. It excludes raw responses, player data, URLs and account details. Same-world tabs can coordinate public updates through BroadcastChannel. Confirmed cleanup preserves the current ranking, associated Quick scores, other mode, map, Today and cooldown. A subsequent full save can still compare with the ranking it replaced, including after a failed local reread is retried on focus. Supported tabs still receive the cleanup notice if the initiating panel closes during deletion. When a full save fails, the player can clear older saved comparisons while keeping the newer unsaved ranking on screen.

Both editions store the starred player IDs in localStorage for the current origin, world and viewing player. A star click changes this list. Other tabs can reread it when the storage entry changes. Simultaneous writes can race. During account sitting or without safe identity or storage, the list stays in memory. The graph selection lasts only for the open panel.

Each retained Full or Quick reading can include public player IDs, tribe IDs, owned village counts and scores from the existing exports. Successful map saves can add packed village positions for affiliated owners. These entries follow the same history limits and cleanup. The added observations omit names, profile links and session data. The Performance table reads only the current and requested observations locally.

A separate map cache holds public player IDs, memberships, village coordinates grouped by owner and the collection time. Both editions share one `localStorage` entry for the latest complete Today row per game origin, world and player. Only the matching server day can be restored. The script skips saving and restoring during account sitting or when identity is missing. Personal scores stay outside public history and tab notifications. The script uses the existing same-origin session without accessing cookie APIs.

The estimated midnight total assumes the average resource pace recorded since server midnight continues. Both resource readings must be from 01:00 or later. Yesterday and seven-day comparisons use at most one observation per day within the hour ending at the displayed time of day. Missing days are skipped. The log shows the last observed values for each day, which may be incomplete.

Both editions share a separate IndexedDB database of complete personal readings. It stores resource amounts, village counts and category timestamps per origin, world and player. Each server hour keeps its latest complete reading, up to 744 over today and 30 prior dates. On access, the script prunes older dates. It skips storage and retrieval on sitting URLs or without player identity. Confirming Clear personal history removes only that log. The current Today row, public data and hourly allowance remain available.

The panel follows the game's own score label even when a player graph is open. A newer native value updates the visible Today row and midnight estimate without another request. The graph controls cannot change which game category supplies the reading.

The panel identifies the account associated with a native score even if it starts as a placeholder. A category change requires a new number. During a refresh, the latest eligible change in each category can update a complete row on screen. Separate page values cannot form a full Today row. If a read fails or the player cancels, the panel restores valid same-day scores with their original age. Each newer on-page value remains visible without changing the saved row. The panel records a valid server date before the clock is ready. It skips known personal-best labels in English, French, Dutch and Japanese. Other wording and languages may need additional checks.

After a failed or cancelled personal refresh, the panel checks the last complete row from this browser against newer changes on the current page. It can recover a row saved in another tab without discarding the more recent score. These page changes stay in memory and leave the stored row and daily log intact.

The complete Today row takes precedence over a native score for the same server second. The panel checks whether another tab saved a conflicting reading while a personal read was in progress. It preserves that complete row on a time tie. Simultaneous `localStorage` writes can still race.

Profile links prefer the active village ID from game data and fall back to the page address. The highlight and tribe jump track changes to the current player’s tribe. A detected player, world or sitter change invalidates the previous native score, clears personal markers and disables profile links and jumps until reload.

The enclosed evidence covers offline checks only. Please advise on permitted testing and market conditions. Please confirm whether the proposed request rate, concurrency, volume, batching, retries, personal reads, exports, session use and local storage meet your requirements.
