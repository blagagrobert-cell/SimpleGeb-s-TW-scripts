# Maintaining the two editions

Both delivered scripts are generated, readable standalone files. They need no module loader or external runtime dependency. Their existing URLs, CommonJS test exports and development launcher/update protocols remain stable.

## Source boundaries

`src/shared/` contains the parser, resource ranking and comparison, request handling, cache, Today parsing/loading and panel code. Keep data algorithms independent of development publishing features. The focused panel source shares both editions' interface and uses edition hooks for development-only behavior.

`src/shared/continents.js` handles the same-origin public village export, strict continent membership parsing and a separate per-world metadata cache. The panel combines that membership with existing player filters. Continent reads participate in panel pacing/cancellation and never change ranking totals or the ranking cache schema.

The bounded reader in `src/shared/continents.js` serves the village export, player points and the four opponents defeated files. `src/shared/points.js` and `src/shared/defeated.js` parse public scores by player ID. The panel reads these files in sequence through the shared pacing and cancellation controls. Only observed values participate in player comparisons. OD total comes from its own file. Neither scores nor distance change tribe aggregation. A 429 response or Retry-After header on an export stops the remaining requests. Cancel a rejected body before releasing its slot. Reject any Content-Range header on an export, even an empty one.

The map cache also stores public village positions packed as x × 1000 + y for each owner. Distance filtering takes the minimum Euclidean distance from the active village and ranks a separate copy of the filtered records. While distance filtering is active, recheck the village locally on the existing timer, navigation and radius changes. A new origin invalidates the previous distance order. Missing coordinates turn off the filter. Legacy caches remain usable for continents. Distance requires a new map load if the saved map has no positions.

The column controls in `src/shared/columns.js` keep sorting and filters separate for each view. Apply those filters and the stable comparator in `src/shared/sort.js` after calculating ranks and before paginating. Missing values sort last in both directions. Column actions must leave the saved snapshots and the active world load alone. Reuse the filtered, sorted results and the table structure on page changes. Delay radius input by 175 ms, then apply the latest value. Enter or a change event applies it immediately. Preserve the pressed header or navigation control through the edit so its first click still works.

The panel's responsive rules live in `src/shared/layout.js` and are scoped to `#sg-combined-records`. The Today table and filter rows respond to their available width, independent of the surrounding game layout. A ResizeObserver measures the ranking wrapper. When its contents would overflow, try wrapping percentages, tighter spacing and then labelled rows with a Sort & filter control. The wrapper keeps a scroll fallback for unusual browser or game styles. Keep search, filters and disclosures mounted while changing pages. Recheck the new rows so a page with shorter values can return to the full table.

`src/shared/details.js` supplies the text-only record date tooltip without requesting data or modifying snapshots. Both editions display **Made by Simple Geb** beside the version in the panel header.

`src/development/` contains the external bootstrap and panel updater. The Library entry does not include them. `src/editions/` explicitly selects each edition's modules and settings; changing edition behavior belongs there rather than in source-text replacements. Keep the previous development panel connected until the replacement confirms it mounted. Restore the original panel and its active observers if the update fails.

Both profiles offer trial intervals of 300/100/50/25 ms and caps of 64/32/18/6/3, defaulting to 50 ms/32 requests. They enforce the selected start interval and count open response bodies against the request cap. These settings still need review. The Library has separate preferences and no external updater.

## Refresh, storage and comparisons

Both editions open without requesting game data. `src/shared/today.js` can observe the current native ranking’s personal score locally when available. Fetch the personal categories only on **Refresh today** or as part of a user-initiated full collection.

Both editions share one `localStorage` entry for the last successful complete Today reading per game origin, world and player. Skip both storage and restoration on account-sitting URLs with a `t` parameter or when player identity is unavailable. Verify the current server day before restoring the row. Never substitute the browser date or combine readings across days.

Use `partialRankingResponse` in both ranking and Today readers to reject HTTP 206 and `Content-Range` before consuming a page. `hiddenScoreText` checks ranking positions, public scores and personal scores, including their ancestors and descendants. Check explicit attributes and inline styles on parsed responses. Those documents lack computed styles, so reject mixed digit fragments split across nested elements. Accept a wrapper around a complete number and native separators in spans. On live pages also check computed styles. Keep a single grouping separator within each integer. Reject line breaks that would merge separate values, including HTML breaks. Personal scores must still use supported text and spans.

`rankingAttempt` in `src/shared/requests.js` starts one 20-second timer for each ranking or Today attempt. A rejected body keeps its slot during cancellation. Stop waiting on caller cancellation or the original deadline. Preserve the first fatal error. If cleanup stalls until the deadline, stop the job before retrying. Normal recovery still uses the shared start interval and Retry-After delay.

Keep the original server day and the last native category, score and timestamp on the current document only. Check the category against the URL when present and the original selection. A switch needs a new score before the panel accepts it. Preserve the observation time of an unchanged reading. Replace standalone page values on category changes without assembling them into a full row. Observe the validated score paragraph through a placeholder, even at opening. Never replay an unchanged score over a restored row. Apply a valid later same-day change to the display after a refresh, including on cancellation. Keep partial data out of storage.

Preserve the previous valid Today display and observation time while a read is pending. On failure or cancellation, use an eligible same-day reading from storage or memory. Keep newer saved readings authoritative. Do not revive a different day, a rejected account context or a superseded reading.

Before saving, check the server date and each category’s server time against the stored row, including readings saved by another tab. For older entries with only a time range, use its end as the latest possible time for each category. A late response for one category must never authorize older values for the others. On a detected change of player, world or sitter context, discard pending results, invalidate the document’s native reading and clear the personal display. Reset cached row highlights and ownership labels and disable the self jump until reload. A rejected value must stay invalid on a panel relaunch. Missing or inaccessible storage must leave manual reads usable.

The personal entry contains no player names, page or session URLs, credentials or sitter details. Exclude Today values from IndexedDB world history and BroadcastChannel messages. Restoring personal values must not advance any world collection timestamps or consume the hourly allowance.

`src/shared/diagnostics.js` describes the scope of each world action in a confirmation prompt. Declining leaves the hourly allowance untouched. Keep world actions disabled while the saved ranking is being restored. On opening, try the other village-count mode if the preferred one has no ranking. Keep the saved preference and label the displayed mode separately. Before a Quick Refresh claims a start, check that the displayed mode matches the selected village-count setting and the saved full ranking is still current.

`src/shared/world-refresh.js` uses IndexedDB to admit one world collection per origin per hour. Both editions, both village-count modes and all tabs share that allowance. Claim it before launching any world network request. Cancel or timeout must abort a pending start transaction. If IndexedDB has already finalized the transaction, use its completion or abort event to decide the result. Removing the panel must stop active work and release its listeners. A committed start counts even if the operation fails or is cancelled. Missing or invalid gate storage blocks world collection. The updated migration marker requires one fresh check of both village-count modes and the map, even if v0.10.16 marked the check complete. Use the map timestamp returned by storage independently of whether the panel is still open. On a failed lookup, block world actions and retry the local check on focus or reopen. Preserve a concurrent claim.

`src/shared/updates.js` coordinates player scores, separate comparison dates, freshness and the countdown. On focus, read the gate locally. Where supported, BroadcastChannel signals that a collection started or saved data changed. Re-read the relevant data from IndexedDB. Never install rows from a tab message or trigger a network request on countdown expiry. If the selected village-count mode has no saved or in-memory ranking, a tab notice can still refresh the displayed mode. While the panel stays open, keep the latest unsaved full result per mode when a saved copy is older.

Both editions share one best-effort `localStorage` entry per game origin for the latest full, quick or map attempt. Store only the time, operation, progress or outcome and safe reason codes, including HTTP status when available. Exclude raw responses, player data, URLs and account context. Show the summary in **Settings** and flag failures or missing results beside restored rankings. Another tab may still be working. Reading this entry must never restart work or change the hourly limit.

| Action | Data and commit boundary |
| --- | --- |
| Load rankings or Full Refresh | Follow and validate all selected ranking pages. Account for all player IDs identified by count probes, including tied ranks and unsupported pagination. Reject an incomplete traversal before saving. Save a complete public roster and its record and statistics observations. Missing optional score exports leave affected values unavailable. Map data has separate storage. |
| Quick Refresh | Start from the saved complete roster for the same world and village-count mode. Read player points, four OD exports and the village map. Validate all six downloads and the roster before saving statistics. At least one public score must match a saved player. Keep the roster, records, resource ranks and full snapshot timestamps intact. Use the actual map write result for the status. A filter reset when a continent disappears must not turn a successful write into an error. |
| Map-only refresh | Read and store village metadata only. Leave record and statistic history intact. |
| Refresh today | A separate user action reads up to three personal category pages. Keep the timestamps and common server-day validation separate from world data. |

`src/shared/cache.js` keeps separate record and statistics observations in bounded IndexedDB history for each origin and village-count setting. The default comparison uses the previous full snapshot for the current full ranking. Quick statistics compare with the most recent full snapshot. Only report a statistics reference date for that comparison when the snapshots contain comparable scores. Never advance the record comparison on a quick or map-only operation.

Normally retain the two latest complete full snapshots. Compact record and statistics history independently over 31 days. Start with one observation per UTC hour in the first 24 hours, per 12-hour slot through day seven and per day thereafter. Track the five categories present in each new observation with a score mask. Retain samples around gaps separately for records, statistics and each available category. A mask records which categories have data across the roster. A comparison still requires a matching player. Older indexes without masks remain readable. Reserve current comparison windows and the latest full snapshots before enforcing the 256-entry bound per world and mode. Quick updates must not age out the record history. Older cached snapshots missing optional scores cannot supply those score changes.

For a 24-hour, 7-day or 30-day comparison, subtract the interval from the latest observation of the relevant source. Select the most recent observation at or before that target, with an inclusive lower bound of 24 hours before the target. Statistics require an observed value for the same player and category in both readings, including zero. If the nearest candidate has no matching pair, continue within the same window. Use the same rule for displayed changes and reference dates. Do not select a later observation, interpolate missing history or turn missing scores into zero. Switching periods stays local.

`src/shared/diagnostics.js` shows score counts over the complete roster. Opening **Record information** or **Settings** reads a history summary for the displayed mode. The estimated byte count uses row counts and record types. It excludes other modes, map data, personal storage and browser overhead. The sample count and comparison dates come from local history.

**Clear older history** requires confirmation and a matching selected mode. Validate the latest full snapshot and associated Quick scores inside the write transaction. Return retained Quick scores to the initiating panel so it can display a newer reading saved elsewhere. Delete only earlier comparisons for that world and mode. Preserve the other mode, map, Today and hourly allowance. Notify same-world tabs of the affected mode after commit. Invalidate deleted comparisons for the displayed mode even when the next refresh is set to a different mode or the local reread fails. Keep any newer unsaved ranking on screen. When a cleanup notice was queued during Full Refresh, compare the stored previous timestamp on reread even if the latest full and statistics times are unchanged. Restore the newly committed comparison when applicable.

`package.json` supplies the release version. Both edition outputs must carry that same version. The cache and preference schemas do not change just because source files move.

## Build and verification

1. Edit the appropriate source module or edition configuration.
2. Run `npm run build` to generate both outputs.
3. Run `npm run check` to verify deterministic output freshness and JavaScript syntax.
4. Run the tests relevant to the behavior touched; CI runs the full existing suite.
5. Commit source, generated outputs and relevant documentation together.

`npm run build:library` and `npm run check:library` remain Library-only convenience commands. Actual-output tests cover isolation, local-only opening, request bounds and complete rankings. Build-contract checks cover both editions; existing launcher/update tests protect saved development entries and handoff behavior.

Keep both outputs readable. Make changes in the source modules and regenerate the scripts. Preserve the recommended immutable quickbar bootstrap URL. A quick collection skips native ranking pages. A full collection still validates every selected source ranking.

## Approval channels

Publish validated development output through the existing release workflow. The review packet can pin the Library bytes on the development branch while review continues. Moving a candidate to `acceptance` and promoting an approved version to `live` are separate decisions under the [approval workflow](approval-workflow.md).
