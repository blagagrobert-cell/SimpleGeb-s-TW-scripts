# Maintaining the two editions

Both delivered scripts are generated, readable standalone files. They need no module loader or external runtime dependency. Their existing URLs, CommonJS test exports and development launcher/update protocols remain stable.

## Source boundaries

`src/shared/` contains the parser, resource ranking and comparison, request handling, cache, Today parsing/loading and panel code. Keep data algorithms independent of development publishing features. The focused panel source shares both editions' interface and uses edition hooks for development-only behavior.

`src/shared/continents.js` handles the same-origin public village export, strict continent membership parsing and a separate per-world metadata cache. The panel combines that membership with existing player filters. Continent reads participate in panel pacing/cancellation and never change ranking totals or the ranking cache schema.

The bounded reader in `src/shared/continents.js` serves the village export, player points and the four opponents defeated files. `src/shared/points.js` and `src/shared/defeated.js` parse public scores by player ID. The panel reads these files in sequence through the shared pacing and cancellation controls. Only observed values participate in player comparisons. OD total comes from its own file. Neither scores nor distance change tribe aggregation.

The map cache also stores public village positions packed as x × 1000 + y for each owner. Distance filtering takes the minimum Euclidean distance from the active village and ranks a separate copy of the filtered records. Legacy caches remain usable for continents. Distance requires a new map load if the saved map has no positions.

The column controls in `src/shared/columns.js` keep sorting and filters separate for each view. Apply those filters and the stable comparator in `src/shared/sort.js` after calculating ranks and before paginating. Missing values sort last in both directions. Column actions must leave the saved snapshots and the active world load alone.

The panel's responsive rules live in `src/shared/layout.js` and are scoped to `#sg-combined-records`. The Today table and filter rows respond to their available width, independent of the surrounding game layout. A ResizeObserver measures the ranking wrapper. When its contents would overflow, try wrapping percentages, tighter spacing and then labelled rows with a Sort & filter control. The wrapper keeps a scroll fallback for unusual browser or game styles. Keep search, filters and disclosures mounted while changing pages.

`src/shared/details.js` supplies the text-only record date tooltip without requesting data or modifying snapshots. Both editions display **Made by Simple Geb** beside the version in the panel header.

`src/development/` contains the external bootstrap and panel updater. The Library entry does not include them. `src/editions/` explicitly selects each edition's modules and settings; changing edition behavior belongs there rather than in source-text replacements.

Both profiles offer trial intervals of 300/100/50/25 ms and caps of 64/32/18/6/3, defaulting to 50 ms/32 requests. They enforce the selected start interval and count open response bodies against the request cap. These settings still need review. The Library has separate preferences and no external updater.

## Refresh, storage and comparisons

Both editions open without requesting game data. `src/shared/today.js` can observe the current native ranking’s personal score locally when available. Fetch the personal categories only on **Refresh today** or as part of a user-initiated full collection.

Both editions share one `localStorage` entry for the last successful complete Today reading per game origin, world and player. Skip both storage and restoration on account-sitting URLs with a `t` parameter or when player identity is unavailable. Verify the current server day before restoring the row. Never substitute the browser date or combine readings across days.

Do not merge the initial native page value into a restored row. A subsequent same-day change in the native score may update that category in the display only. Preserve the saved complete reading after a partial or failed read. Handle unavailable or invalid storage without requesting replacement data on opening.

The personal entry contains no player names, page or session URLs, credentials or sitter details. Exclude Today values from IndexedDB world history and BroadcastChannel messages. Restoring personal values must not advance any world collection timestamps or consume the hourly allowance.

`src/shared/world-refresh.js` uses IndexedDB to admit one world collection per origin per hour. Both editions, both village-count modes and all tabs share that allowance. Claim it before launching any world network request. A committed start counts even if the operation fails or is cancelled. Missing or invalid gate storage blocks world collection.

`src/shared/updates.js` coordinates player scores, separate comparison dates, freshness and the countdown. On focus, read the gate locally. Where supported, BroadcastChannel signals that a collection started or saved data changed. Re-read the relevant data from IndexedDB. Never install rows from a tab message or trigger a network request on countdown expiry.

| Action | Data and commit boundary |
| --- | --- |
| Load rankings or Full Refresh | Follow and validate all selected ranking pages. Save a complete public roster and its record and statistics observations. Missing optional score exports leave affected values unavailable. Map data has separate storage. |
| Quick Refresh | Start from the saved complete roster for the same world and village-count mode. Read player points, four OD exports and the village map. Validate all six downloads and the roster before saving statistics. Keep the roster, records, resource ranks and full snapshot timestamps intact. Failure to save the map after the statistics commit is reported separately. |
| Map-only refresh | Read and store village metadata only. Leave record and statistic history intact. |
| Refresh today | A separate user action reads up to three personal category pages. Keep the timestamps and common server-day validation separate from world data. |

`src/shared/cache.js` keeps separate record and statistics observations in bounded IndexedDB history for each origin and village-count setting. The default comparison uses the previous full snapshot for the current full ranking. Quick statistics compare with the most recent full snapshot. Never advance the record comparison on a quick or map-only operation.

Retain the latest two complete full snapshots separately. Compact historical observations over a 31-day horizon using the newest timestamp of each source independently. Keep the latest observation per UTC hour in the first 24 hours, per 12-hour slot through day seven and per day thereafter. Quick updates must not age out the record history. Earlier full snapshots can still supply comparisons for the values they contain. Older cached snapshots missing optional scores cannot supply those score changes.

For a 24-hour, 7-day or 30-day comparison, subtract the interval from the latest observation of the relevant source. Select the most recent observation at or before that target, with an inclusive lower bound of 24 hours before the target. Display the actual times used. Do not select a later observation, interpolate missing history or turn missing scores into zero. Switching periods stays local.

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
