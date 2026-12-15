# Script Library review candidate

## Identity and status

Simple Geb prepared [Combined daily records v0.10.19](submissions/combined-daily-records-v0.10.19/README.md) on `codex/combined-records` for review. The panel header displays **Made by Simple Geb** beside the version. The packet identifies the exact `scripts/library/combined-records.js` commit and SHA-256. Preparing it leaves `acceptance` and `live` unchanged. The author has yet to submit the candidate for approval.

Shared modules and explicit edition entries under `src/` generate both standalone scripts. Use the Library file for submission. The development file `scripts/combined-records.js` includes a hosted launcher and Update feature for testing.

## Function

Reads the native in-a-day scavenging and resource-plunder rankings, joins player IDs and ranks the sum of their best-ever daily resource records. Dates may differ. The villages-plundered ranking supplies a separate count, not part of the resource total. Tribe totals sum listed members' records, not the full tribe roster or a shared calendar day.

The panel provides player and tribe views, local search and pagination, navigation to the viewer’s own row, per-world settings and comparisons of resource records, ranks and public statistics. Separate freshness indicators distinguish records, statistics, the village map and personal Today scores. Their timestamps can differ.

In the player view, **Points** appears between **Rank** and **Player**. The four final columns show opponents defeated as attacker (**ODA**), defender (**ODD**), supporter (**ODS**) and the separately published **OD total**. These five statistics use comparable observations in the same world and village-count mode. Missing values display an em dash and are excluded from change calculations. A reported zero remains visible. Older snapshots may lack some of the values.

These are public scores by player ID. The exports can lag the game or update at different times. The panel reads the total directly from its own export. These scores have no effect on resource totals, rank or tribe calculations.

Hover, focus or tap a player's plundered resources, villages plundered or scavenged resources to see that value's own record date. The three dates remain in the snapshot. The table no longer needs separate date columns.

The panel keeps loading actions in the header, Today above the filters and pagination directly above the ranking table. The status and filter rows stay aligned when switching between Players and Tribes. Settings holds village-count inclusion, interval and concurrency. Map data controls membership refresh. The ranking fits the available width by wrapping percentages or stacking labelled values with expandable sorting controls. **Record information** reports the number of listed players with a value in each of the five public score columns. Zero is a valid observation. The panel also lists comparison availability and the dates used for each period.

Ranking headers sort every matching record before pagination. Rank starts in ascending order. Selecting a score header puts the highest values first. Selecting it again reverses the order. Missing scores stay last and each row keeps its original rank number. The selected header exposes its sort direction to assistive technology. Pagination reuses the filtered and sorted rows and existing table structure. The panel checks whether the new rows fit the full table each time you change pages.

The funnel beside each available header opens a text match for names and tribes or inclusive numeric bounds for scores and other numbers. Multiple active filters combine with the existing search and view controls. Players and Tribes keep separate column filters. **Clear** resets the search and column filters for the current view. Filtering, sorting and paging use the loaded data without new requests.

An Individual players continent dropdown intersects current village-export presence with tribe/search filters, preserving full player-wide records and global ranks/percentages. It defaults to All each launch, lists only populated continents and hides in Tribes. It is not a measurement of resources earned on a particular continent or historical ownership.

The **Within distance** checkbox starts off and uses the active village as the center. It works independently of the continent dropdown. A player must satisfy every active filter. Clearing the checkbox retains the selected continent and restores resource ranks. The user can set the radius in fields. A player qualifies if their nearest village in the cached public export falls inside that radius or on its boundary. Distance ranking is local to this view. The resource metrics keep their player-wide values. Changing the radius makes no requests. Older map caches need a map, quick or full refresh when the hourly allowance permits. The radius applies 175 ms after the last edit or immediately on Enter or a committed change. The first click on a header or navigation control after editing the radius still applies.

## Requests and proposed review profile

**The proposed default is 50 ms between starts and up to 32 simultaneous requests.** The game team has yet to confirm any numerical per-request limits. Both editions enforce global start spacing and count each response body against the selected concurrency limit.

The **Script Library Rules** observed on Beta zz1 on 3 December 2026 prohibit world-data collection more than once per hour. Both editions share one persistent hourly allowance in the browser for the current origin. This covers Load rankings, Full Refresh, Quick Refresh and map-only refreshes in both village-count modes. Cancellation or timeout aborts an uncommitted start so a delayed write cannot count against the hour. A committed start counts even if the operation fails or is cancelled. IndexedDB serializes competing starts across tabs and reloads. Missing or invalid gate storage prevents world collection. The countdown never triggers requests. The browser rechecks the allowance locally on focus and uses BroadcastChannel where available to coordinate same-world panels.

Before a collection, the player confirms its scope and the one-hour cost. Declining consumes no allowance. Quick Refresh checks the selected village-count mode and current saved roster before starting the hour. The upgrade check uses both saved ranking modes and the map to carry forward the remaining wait. It rechecks older migration markers from v0.10.16 once. Closing the panel while the map loads cannot erase that wait. A failed storage check blocks world collection until a successful local retry on focus or reopening.

Library controls offer intervals of **300/100/50/25 ms** and request caps of **64/32/18/6/3**, ordered high to low and defaulting to **50 ms/32 requests**. Saved valid per-world Library preferences take precedence. The hard concurrency ceiling is 64; the job uses the selected pace and cap without changing completeness checks.

- Opening restores local data without game-data requests. Both editions can restore a complete personal Today row for the same world, player and verified server day. An observed same-day change on the native ranking page can update that category in the display only.
- **Load rankings** and **Full Refresh** traverse both complete resource rankings and, by default, the village ranking. The first pages also supply personal Today values where available. Omitting the village ranking may require one additional personal village page. A full collection reads up to six public exports. Failure of an optional score export leaves that statistic unavailable.
- **Quick Refresh** needs a complete saved ranking for the current world and village-count mode. It updates five public statistics and the map through six exports, without requesting ranking pages. Only a full collection updates the record roster, tribe assignments and resource ranks. Quick Refresh requires at least one matching score across the saved players.
- The six exports are `/map/player.txt` for points, `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt` for OD scores, and `/map/village.txt` for continent membership and distances. Each is requested at most once per collection with the selected pacing and a body-inclusive timeout. Export requests have no automatic retry. A standalone map refresh requests only the village file. HTTP 429 or Retry-After on an export stops the remaining downloads. Rejected response bodies are cancelled.
- **Refresh today** is a separate user action reading up to three page-zero category pages. The treatment of these personal reads under the hourly rule still needs review.
- Village export reads require a complete HTTP 200 response with no Content-Range and reject redirects, unexpected response URLs and HTML. Streamed payloads are capped at 100 MiB, parsed exports at 1,000,000 rows, with bounded row/name lengths and coordinates 0–999. Malformed or duplicate records invalidate the whole index; no partial membership cache is written.
- Count discovery uses bounded probes and reuses their results. Native next links control ordered traversal even with unknown totals. Unexpected ranking notices, malformed offsets, impossible numeric rank gaps and early ends contradicted by later occupied pages prevent publication. The final traversal must include every player identified on a count probe, even if tied ranks or unexpected navigation prevented the script from locating that page.
- Each category is bounded to 10,000 pages and 30 discovery probes: at most 30,090 logical ranking requests for three categories. Each logical read permits at most three actual attempts; Today-only loading permits at most nine attempts.
- Requests time out after 20 seconds. For ranking and personal pages, transient network errors, timeouts and HTTP 429/502/503/504 responses permit two retries after one and two seconds, respecting Retry-After. A server wait above 60 seconds stops recovery. Detected authentication or CAPTCHA pages, unexpected response origins and parser failures are not retried.
- Cancelling or removing the panel stops pending requests and retry waits. There is no gameplay automation, polling, Premium interaction or automatic reaction to account events.

Please review whether a multi-page full collection, the six public exports for Quick Refresh and the personal Today reads meet the one-action-per-click rule. The observed hourly limit establishes no approval for the proposed batching, retries or request rate.

## Submission artifact security

The explicit Library build excludes the development GitHub/CDN bootstrap, panel Update action and their handoff code. Both editions assemble shared modules into readable standalone files. The Library makes ranking and public map reads only on the current game origin, with no external runtime dependencies or telemetry. Its settings use a separate namespace so development preferences cannot overwrite Library choices. Configuration remains in the panel, without code edits.

The preference namespace is `sg-combined-records:library-settings:v1:`. Shared sanitized world snapshots remain local data; runtime request settings are separately validated.

Names and record details render as text; remaining native tooltip integration escapes HTML. Private saved game HTML is development input and is excluded from Git. Fixtures use synthetic records. Do not include account credentials or session/village/sitter URLs in the submission package.

## Local storage and accuracy

**Settings** shows the last full, quick or map refresh attempt. Both editions share one best-effort `localStorage` entry per game origin with the time, operation, last step or outcome and safe reason codes, including HTTP status when available. It excludes raw responses, player data, URLs and account details. A restored ranking also flags failures or missing results. Another tab may still be working. Reading the summary makes no requests.

IndexedDB stores complete public snapshots and a compact history by world origin and village-count setting. The two latest full snapshots retain public player and tribe IDs, names, records, available scores and collection times. Older observations use compact numeric data for comparisons. Quick observations preserve player IDs and statistics separately from the full rankings. Profile URLs are rebuilt from the current page. The public history excludes personal Today values, session context and URLs.

If the selected setting has no ranking, another tab’s notice can still update the mode on screen. Switching settings preserves newer unsaved rankings in memory for the life of the panel.

The history keeps observations for up to 31 days relative to the newest record or statistic observation, independently for each source. Older samples are compacted over time. **Since last full snapshot** compares the latest full records with the preceding full records. After Quick Refresh, statistics compare with the latest full statistics. **Last 24 hours**, **Last 7 days** and **Last 30 days** select the closest available observation at or before each source’s target time, up to 24 hours earlier. For statistics, the panel uses the nearest eligible reading with at least one player and score category present in both observations. Zero counts. The panel displays actual dates. A full ranking may supply a record comparison while the statistics reference is unavailable because the scores cannot be compared. Reusing saved data and changing periods require no requests. Extra observations are kept around gaps to preserve comparisons within the 24-hour tolerance.

**Settings** shows a count, oldest date and estimated ranking size for the displayed village-count mode. The estimate uses roster and history row counts and excludes the map, personal data and browser overhead. **Clear older history** requires confirmation and only affects the selected mode in this world. It keeps the latest full ranking and shows its newest retained Quick scores, including updates from another tab. The other mode, map, personal Today cache and hourly limit are unaffected. Tabs receiving a cleanup notice drop the affected comparisons for the displayed mode even if a local reread fails. They retain newer unsaved data.

Map metadata uses a separate IndexedDB cache with one validated snapshot per world origin. It stores populated continent codes, public player IDs, their continent memberships, compact public village coordinates grouped by owner and the download time. Village names, village IDs, game URLs and private account context are excluded. The active village location comes from the current page. A missing or invalid map index cannot produce a valid empty filter result.

A full ranking is saved only after complete traversal. Failed, cancelled or incomplete ranking loads preserve the previous complete ranking. Quick Refresh checks the roster and all six downloads before saving statistics. A failed download leaves previous observations intact. If saving the separately cached map fails after the statistics commit, the panel reports the storage problem. Previews remain provisional. Tribe changes can reflect membership as well as record changes. A reset to All continents after a continent disappears is reported separately from any map save error.

The two editions share a separate `localStorage` entry for the latest successful complete Today reading per game origin, world and player. Neither edition saves or restores personal readings if the URL has the account-sitting parameter `t` or the current player ID cannot be identified. The entry excludes names, URLs, sitter details and credentials. Personal scores stay outside public comparison history and BroadcastChannel messages.

Restoration requires a verified matching server day. The initial native score leaves the restored row unchanged. Reopening on the same document keeps the original observation time of an unchanged score and prevents a category selection alone from relabelling it. The panel watches a valid native score paragraph even if it starts with a placeholder. A later same-day change can update the display after a refresh finishes or is cancelled. Only complete personal reads enter storage.

Ranking and Today readers reject HTTP 206 and Content-Range responses. They check for hidden digits, including hidden ancestors. Computed styles are available on live documents. Parsed responses use explicit markup and inline styles. The script rejects ambiguous numbers split across nested elements while allowing the game’s separator spans. Reopening the same document after midnight skips previously observed score markup. On detecting a player, world or sitter change, the script clears the personal display and stops using the native score until reload. It checks the server day and time for each category before replacing a stored reading, including one saved by another tab. Live behavior around midnight remains to be verified.

## Evidence and remaining gates

- Development correctness, cache, comparison, retry, cancellation and update checks are recorded in [verification.md](verification.md).
- Regenerate and validate the **actual Library artifact** with `npm run build:library`, `npm run check:library` and `node --test tests/library-artifact.test.cjs`. These check external dependencies, local opening, isolated preferences and request bounds. Record the results against the submitted commit; development checks alone are insufficient.
- The in-game **Script Library Rules** have now been read in an existing authenticated Beta session, at **Settings → Community Scripts Author → Script Library Rules**. The hourly restriction triggered the v0.10.7 revision. The remaining exact-form requirements and author licence acceptance must be checked at manual submission; no form was submitted or agreement accepted here.
- Obtain permission for the relevant test environment and record representative runtime, world and language behavior, performance, same-day Today restore, server midnight and player changes, local history, cross-tab behavior, quick and full refreshes, restore and cancellation. Limit compatibility claims to the tested cases.
- Ask reviewers to accept or revise the proposed request profile and batching behavior.
- Submit the frozen candidate through Beta zz1 in-game. Record the decision, exact artifact hash/version, market/world scope and any conditions before promotion to `live`.

## Sources checked 2026-12-03

- [Official Script Library FAQ and review criteria](https://support.innogames.com/kb/TribalWars/en_DK/6023): submission route, in-game configuration, no third-party requests, security and performance review.
- [English International rules](https://www.tribalwars.net/en-dk/page/rules): approval, accessible/unobfuscated source and one-action-per-click rules. No approved numeric spacing/concurrency was found there.

The [approval workflow](approval-workflow.md) governs repository channels. A green build or an acceptance branch is not game-team approval.

The observed in-game rules also prohibit cookie use, automatic/account-reactive requests, excessive requests, third-party servers, Premium replication/exchange interaction, bot-check interference and multi-action clicks outside specified renaming exceptions. The script does not read/write cookie APIs; authenticated same-origin fetch uses the existing browser session, whose treatment requires reviewer confirmation. Official hosting, a meaningful description, in-game configuration, requested-market compliance and author licence acceptance are submission requirements. These findings are recorded in the prepared submission evidence without publishing private page/session data.
