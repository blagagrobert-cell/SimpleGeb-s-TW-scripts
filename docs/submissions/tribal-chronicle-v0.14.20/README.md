# Tribal Chronicle v0.14.20

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Empty first page in v0.14.20

When a category has no previous positive records and opens empty with a Next link, both editions reread the first page before advancing or using it for the preview or Today. This includes the first time a player enables **Villages**. A replacement with players must be full, with the same link, valid numbered ranks, scores in order and no duplicate players.

If both reads are blank with the same link, the linked page must also be empty. Players there block saving. A category with previous positive records still stops after two blank opening reads. The change adds no unlinked reads and keeps one recheck per category, the hourly limit and the same request pace.

## Linked empty pages in v0.14.19

Both editions can reread an empty page before following Next when a full page links to it and Next points to the expected page. This also works on a first load, when the ranking grows and when first enabling **Villages**.

If previous records show that more players should follow, the replacement must be full. Otherwise, an empty or short reply can mark the end only after the script checks the next page. Unverified gaps block saving. That release kept the existing first-page checks, hourly limit and request pace.

## Empty middle page in v0.14.18

Version 0.14.18 introduced the recheck for a linked empty middle page when the previous positive record count showed that more players should follow.

A full replacement must keep the same navigation, with verified numbered ranks, scores in order and no duplicate players. If recovery fails, the previous Full stays saved. An eligible Quick Refresh can still update statistics and the map. This uses the existing single recheck per category and the same hourly collection.

## Linked empty final page in v0.14.17

A final page with one player can appear empty if the response omits that row. A newcomer on an earlier page can keep the count unchanged. In both editions, when a full page links to that empty page, the script can reread it if the missing player’s previous positive score was at or below the last score on the full page.

This uses the category’s single recheck within the same hourly collection. It follows an explicit link and never guesses an offset. Only a fresh response can restore the player. The offline checks cover final page sizes from 1 through 25.

## Missing last player in v0.14.16

A newcomer can hide a missing last player even when the count stays the same and ranks are consecutive. In both editions, a short final page can use the category’s single recheck if a missing player’s previous positive score would fit at the bottom.

The recheck stays within the original hourly collection and must confirm the players, ranks and navigation already seen. A player can still leave every category. Previous scores never fill missing rows, and some omissions cannot be detected.

The offline checks start with 74 players. A newcomer moves the last player to rank 75, but the first response still ends at 74. In one replay the recheck restores that player with a fresh score of 25 and keeps the previous score of 24 in history. In the other replay the player stays absent from every category and the ranking finishes with 74 players.

## Refresh reliability in v0.14.15

Both editions can recheck a short final page when the numbered ranks prove a row is missing, even on a first load or when the ranking has grown. This uses the category’s existing single recheck. An unresolved gap prevents saving the ranking.

Changing filters as the hourly countdown expires now leaves eligible refresh buttons available. The panel respects any remaining restrictions and waits for a manual refresh.

The offline check starts with 74 players. A new ranking of 75 temporarily skips rank 63. The script rechecks the final page once and saves all 75 players. Changing the size filter at the hourly deadline then unlocks Full, Quick and map refresh without fetching data or starting a new cooldown.

## Player size filter in v0.14.14

In **Players** and **Favorites**, the optional checkbox keeps players with at least one twentieth of your points. With 20,000 points, you see players with 1,000 or more. Unknown scores are hidden while checked. The filter uses your points from the game page or your ranking row. It is disabled without a complete ranking or a reference score.

The checkbox starts off each time you open the panel. It sends no requests, changes no tribe totals and works with **Within** before distance ranks are assigned. This points comparison cannot confirm attack eligibility.

## Refresh checks in v0.14.13

Before every full collection, both editions check the newest Full snapshot across both **Villages** settings for missing scavenging or plundering records. A later Quick Refresh does not change that reference. Village counts, comparison history and eligibility for Quick Refresh stay separate for each setting.

Redirects stop collection without a retry or a request to the redirect destination. This covers ranking pages, Today, the extra personal village page with **Villages** off and public exports. An hourly start already recorded still counts.

In partial results, a missing positive resource record in another category appears as a dash and the combined total shows a minimum. An eligible Quick fallback waits for any remaining HTTP 429 retry delay. The hourly allowance and request limits are unchanged.

The offline checks simulate a 24-of-25 final page with both settings saved and a newer Quick reading. They check the recovered total and the original comparison history. Separate checks cover redirects on the personal village page and the first public export.

## Preserving complete rankings in v0.14.11

Both editions check a suspicious short or empty final page against the applicable complete ranking. The first, middle and final pages share one extra read per category. A replacement must preserve the original players, ranks and navigation.

If a still-listed player loses a previously positive entry in an enabled category, the panel keeps the last complete ranking. A zero shown by the game remains valid. Players who disappear from every category can leave the roster. A matching saved roster can still receive Quick updates under the original hourly start.

A full collection retries a failed local ranking lookup before spending the hour. If the lookup fails again, the collection stops. The panel also checks for offline status or a visible login or verification prompt while the browser can still cancel the start. Once recorded, the hourly deadline survives failure, cancellation and upgrades.

The offline validator checks recovery after a blank or 24-of-25 final page and a replacement at the exact missing position. It verifies that a failed local retry and an access refusal during the hourly write each leave the allowance available.

## Ranking checks and shared refreshes in v0.14.10

A player moving while the script rechecks a short page can leave a gap between that page and the next one. When the original players’ ranks change on the replacement page, the panel stops the ranking and keeps the last complete records. An eligible Quick fallback can still update statistics and the map within the same hourly collection.

If a previously populated category starts empty, the panel reads that page once more. A second empty result cannot replace the saved ranking. The script also checks for players beyond an unexpectedly early end, including a first or short final page. These checks stay within the existing request limits.

Both editions allow one collection at a time across tabs on the same game origin. A competing click asks the player to retry and leaves the hourly allowance unchanged. **Refresh today** can run during a world cooldown once the other collection ends. Players should close and relaunch older panels in all tabs.

The offline validator checks for premature endings and a moved replacement. It also holds a Today response open while a second tab tries to load world data, then verifies that cancellation releases the lock.

## Refresh safeguards in v0.14.9

Each ranking follows the game’s native Next links in order. Progress shows pages loaded for each category and its final total when complete. Different categories can load concurrently within the same request limits. This removes stale page-count reads that could mix records from before and after a player moved. Changes during a live ranking traversal are still possible.

A first page one row short of its Next offset can use the single recheck for that category. It must return a full page with the original player IDs and the same Next link. If the result remains incomplete, a matching saved roster can still receive Quick updates under the original hourly start. An offline interruption during fallback now reports the active cooldown accurately.

A visible login or verification prompt stops the action before it spends the hour. The script checks again during collection. If a text export returns HTML, it stops further downloads and leaves any already committed hourly start intact. The player must resolve access through the game.

The offline validation checks native order on 402 pages, a transient 24/25 first page, the earlier short page at offset 2275 and verification before and during collection.

## Incomplete rankings in v0.14.8

Two short readings can recover one page if they agree on all shared records and account for every position between verified neighbours. Each category still allows just one recheck. If both readings show the same single gap, the panel can display a separate **View partial results** option after traversal. The previous complete ranking stays visible by default. Without a saved ranking, the temporary view opens directly. A dash means unavailable and **≥** marks a minimum. The panel excludes partial rows from saved rankings, history and comparisons.

The Full confirmation explains that a ranking integrity failure can still allow a Quick Refresh for the saved roster with the same **Villages** setting. It uses the original hourly start and the same six public exports. Cancellation, access failures, incomplete downloads and server pauses stop collection. The last attempt distinguishes incomplete rankings from saved statistics and map data.

When a newer Quick arrives from another tab after a local Full save failed, this panel keeps the unsaved records and shows newer statistics for matching players. Records and statistics retain separate dates.

Offline validation reproduces a 24-of-25 scavenging page at offset 2275 followed by more records at 2300. Both the transient and persistent cases use one recheck. The persistent case verifies the saved ranking, updated points, OD, map and unchanged hourly deadline. Switching views uses no requests.

## Refresh recovery in v0.14.7

All world actions wait for the previous request interval before recording a start. An offline browser, an invalid game page or cancellation during this wait leaves the hour available. An update preserves the existing deadline. A committed collection still counts if it fails or the user cancels.

A network interruption or a 20-second timeout can trigger one additional attempt for the affected public export. Both attempts use the same hourly start and the fixed request limits. Invalid responses, server pauses and cancellations never trigger this retry.

If browser storage fails after a download, **Retry save** can save completed data while the panel remains open. It preserves the observation time, checks for newer data from other tabs and makes no game requests. Closing the panel or starting another world collection discards the pending retry. The offline validation simulates a failed ranking write followed by a local retry and checks the previous snapshot, request count and hourly deadline.

## Short ranking pages in v0.14.6

Version 0.14.6 introduced one short-page recheck per category when the next page also contains players. A full replacement must contain all original player IDs, have the expected number of rows and link to the same next page. The current version also supports the two-reading checks described above.

The recheck uses the existing hourly start and the same request limits. It allows one attempt with no retry. A short last page followed by an empty page can now use that same recheck if it ends earlier than expected. The offline validation simulates a short scavenging page at offset 2275 followed by more records at 2300.

## Fixed request limits in v0.14.5

Both editions wait at least **300 ms between game request starts** and keep **at most three requests in flight** until their responses finish. The panel displays these limits in Settings. It ignores older speed choices and retains other saved preferences. Full rankings can take longer.

**Refresh today** remains a separate manual action during the hourly world cooldown. It shares the same request spacing and respects server pauses. Please confirm whether these personal category reads should count as world collection. The midnight estimate, daily history and updates from scores already visible on the page remain local.

## Compact rankings in v0.14.4

**Combined** keeps its percentage visible. Hover over, focus or tap a **Plundered** or **Scavenged** value to see its date and percentage of the player or tribe leader. Only changes appear beneath the score. Scores of zero remain visible and missing scores show a dash.

The status row groups matching ages and keeps different or missing readings separate. Open **Details** beside **Map** for exact collection and comparison dates. The Today header has its own **Details** for server times. **Est. by midnight** keeps the total, plundered and scavenged estimates together under the daily row, next to **Daily history**.

## Red section bars in v0.14.3

The title, Today and Rankings bars use a red texture with gold edges. Red ranking headings use gold sort markers and highlighted active filters. The comparison controls, ranking rows and player history keep light backgrounds. The texture is embedded in the script and uses no external service.

## Single-line names in v0.14.2

The panel uses available space beside the game column to keep ranking names on one line. The rest of the game keeps its width. On smaller screens the ranking compacts or stacks its values. Exceptionally long names can end in an ellipsis. Resizing uses no game requests.

## New name in v0.14.1

Tribal Chronicle is the new name for Combined daily records. Both editions still use the same script paths and browser storage keys. Existing snapshots, favorites, personal history and display preferences remain available. The file inside the ZIP keeps the name `combined-records.js`.

## Panel changes in v0.14.0

The header groups refresh actions with the hourly countdown. The status row shows the age of records, statistics and map data. Open **Details** for exact times. Collapse **Today’s resources** to keep the available total and refresh action above the rankings.

The **Rankings** row contains list filters. The comparison period, player tools and **Columns** sit together above search and paging. The panel adapts to narrow screens and uses the game's parchment colors and table styling.

**Columns** controls the visible scores in each complete table. Rank and the player or tribe name remain visible. Hiding a column clears any sort, filter or Biggest gains selection for that column. Selecting a hidden score for gains reveals it while in use. **Show all** restores the current table. The browser saves layout choices per origin, world and edition. The four tables keep separate column choices. These actions make no game requests.

## Tribe performance

In **Tribes**, select **Performance** to see total points, growth, changes for continuing members, average growth, ODA, ODD, ODS and OD total. The expanded row shows arrivals, departures, coverage and score changes by metric. **Records** retains the original contributor ranking.

The public player export supplies the roster and owned village counts. Comparing two paired village maps gives observed gains and losses of locations, including changes due to membership. Transfers within the tribe cancel. This does not establish how the locations changed hands. Older snapshots may cover only listed contributors.

Full and Quick Refresh reuse the existing export reads. Membership, scores and paired public map positions are stored locally with the corresponding ranking history. Switching between tables uses no requests and leaves the hourly allowance unchanged.

## Player tools

**Favorites** adds a star to each player. Select Favorites in the Rankings menu or click the star count. Both editions share only starred player IDs in localStorage for the same game origin, world and viewing player. Stars are temporary when sitting, when player identity is missing or when storage is unavailable.

**Biggest gains** sorts the filtered Players or Favorites list by the selected change. Points and opponents defeated use statistics readings. Record improvements use full ranking snapshots. Zero is a valid change. Players without a comparison appear last.

**Compare players** lets the viewer choose two to five listed players across pages and views, including their own player with Add me. Show graph displays the players on common axes. Select a metric and range, highlight a player or inspect a shared date. The legend compares that observation with the latest reading. Graph selection stays in memory.

All three features use the existing data and leave the hourly world allowance and request profile unchanged.

## Personal performance and player history

**Today’s resources** estimates the midnight total using each resource's measured average pace since server midnight. The estimate starts with readings from 01:00 onward. Bursts of activity and breaks can change the outcome.

**Daily history** compares a complete reading with yesterday and up to seven previous server days, using one reading per day at or up to an hour before the displayed time. It shows the sample count and the last observed values per day. Earlier days can be incomplete. A separate local database keeps the latest complete observation per hour for today and the previous 30 days. Players can clear that history while keeping Today and their public snapshots.

The graph before each player name in a complete ranking opens current values, comparison dates and 24-hour, 7-day and 30-day changes. Choose a metric to inspect the saved readings. World rank stays independent of distance order. The village metric is the villages plundered record. Only public statistics use Quick Refresh observations.

Open the panel on **Rankings → In a day**. Launching from another game screen navigates there. Launch again after the page loads. Opening the panel on the ranking page uses local data without additional game requests. Each world collection requires the player’s confirmation and shares one hourly limit across both editions, ranking modes and tabs. **Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. A server pause during a public export stops further downloads in that collection.

## Comparisons

**Last full snapshot** is the default. Record changes use the two most recent complete readings for the same world and village-count mode. An in-memory reference is labelled as unsaved. After a Quick Refresh, statistics compare with the latest full snapshot. A change requires a score for the same player and category in both readings. Quick Refresh never advances the record comparison.

For **24 hours**, **7 days** or **30 days**, the panel counts back from the latest record and statistics observations separately. It selects the nearest eligible reading at or before each target, up to 24 hours earlier. Statistics need at least one player with a value for the same score category in both observations. Zero counts. Missing data stays unavailable.

The personal score parser recognizes known historical phrases such as “personal best”, “personal record”, “record personnel”, “persoonlijk record” and “自己ベスト”. Current-day score labels can still be localized. The checks do not establish coverage of every translation.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

Consult the generated `validation.json` and `validation-log.txt` for the tested bytes and results of the offline cases. Verify them before review. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/tribal-chronicle-v0.14.20/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/tribal-chronicle-v0.14.20-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
