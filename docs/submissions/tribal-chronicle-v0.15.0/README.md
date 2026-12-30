# Tribal Chronicle v0.15.0

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## What changes in v0.15.0

Both editions show newer verified results when a Full Refresh cannot confirm every record. The previous complete ranking remains available for comparisons.

- **Provisional rank** compares players with known resource totals. Coverage shows the fraction and percentage of listed players whose totals can be verified.
- A confirmed earlier gap can leave an entire ranking incomplete. When verification reads run out, the script can still keep scores from a short final page that passes the checks below.
- The hourly limit, verification allowance, request spacing and concurrency stay unchanged.

## Shared verification allowance

Both editions can spend the available verification reads where a ranking changes during a Full Refresh. With **Villages** off the two resource rankings share **two extra reads**. With it on, all three rankings share **three**. For example, two short scavenging pages can each be checked once even when the other rankings need no correction. Each offset in each category gets at most one verification attempt, with no transport retry.

The script follows the game’s Next links in order. When possible, it reads neighbouring pages close together. It can start a ready request in another category while a response is pending. The limits remain 300 ms between starts and three simultaneous requests through body completion.

If the last player on one page also appears first on the next, the script can reread the preceding page. It accepts a correction only when one insertion explains the overlap. The original players must remain in sequence with their scores and dates unchanged. The two pages must fit together with unique IDs, consecutive ranks and strictly descending scores. A tie entirely before the affected pages can explain a consistent difference between rank numbers and row positions. Tied scores within the disputed sequence cannot prove a move. A failed check leaves the last complete ranking intact.

After the shared checks run out, the script can still follow the existing link past an interior page that is one record short if the surrounding ranks, scores and player IDs establish both boundaries. It omits the entire unchecked page. An uncertain boundary stops the affected ranking. Either outcome leaves the ranking incomplete.

If a ranking already has a confirmed gap and no checks remain, the script can keep the scores observed on a short final page in the partial result. The page must begin at the expected position, have consecutive ranks and unique player IDs, and preserve the score order across the boundary. A decrease from a known personal record disqualifies the page. A mechanical Next link must lead to an empty end. The missing scores stay unknown.

## Reading partial results

The panel shows the latest usable partial result if it is newer than the complete ranking for that game origin and **Villages** setting. This applies when the collection ends and when you reopen the panel. A newer Quick Refresh can update statistics and the map while keeping the record time unchanged. Expand **ranking issues** to see each affected category, the reason and the page offset when known.

Coverage measures how many listed players have a verified resource total. For example, three known totals among five listed players give 60% coverage. Even 100% covers only the players in the result. Entirely missing players cannot be counted.

Only players with known scavenging and resource-plunder scores receive a provisional rank. Zero qualifies as a known score. Two totals of 100 tie for first place and the next lower total ranks third. An incomplete total has no rank. Search and pagination preserve combined ranks and coverage. With **Within** enabled, provisional distance ranks count only matching players with verified totals. Partial results omit leader percentages.

A dash means unavailable. A combined total marked **≥** is a minimum. For example, 600 plundered with an unknown scavenging score gives **≥ 600**. A missing village count alone leaves a known resource sum intact. A skipped page or early stop can leave the number of missing players unknown.

Both editions try to save the latest partial result under a separate IndexedDB key per game origin and **Villages** setting. A newer complete ranking retires it for that setting. If a partial save fails, the current panel can still show the result.

When both are available, choose **View complete ranking** to inspect the last complete snapshot and **View partial results** to return. Neither action uses a request or another hourly start. Partial rows stay outside Full and Quick records, history, graphs and comparisons. A successful Quick fallback can supply fresh statistics for matching players from the saved complete roster. If it fails, those scores stay unavailable in the partial view.

## Request scope and review

The player confirms a single world collection. Both editions, village-count settings and participating tabs share one committed start per hour per game origin. A failed or cancelled collection keeps its deadline. Full Refresh can use its six public exports for a matching saved roster when the ranking remains incomplete. Cancellation, redirects, access failures, broken downloads and server pauses stop collection.

The maximum number of verification attempts for a collection is unchanged. Individual rankings can use several attempts at different offsets. Please review the checks for rank jumps, movements and out-of-order scores, the preference for neighbouring pages and the conditions for continuing collection. The Quick fallback and independent personal reads also need confirmation. See [the request and storage details](submission-message.md) and [the review checklist](requirements.md).

## Ranking safeguards

The script checks first, middle and final pages, including an empty page with a Next link on first load. It can verify a suspected ending against an adjacent page. A previous score can indicate a missing player but never supplies a replacement value. Different observations can still miss a change in a live ranking.

Before using the hour, both editions check the newest complete resource records across both **Villages** settings. Village counts, comparisons and Quick eligibility depend on the selected setting. A missing positive record for a player who still appears elsewhere blocks a complete save. An explicit zero remains valid. A player can leave every category.

An eligible Quick fallback respects any remaining HTTP 429 delay and uses the original hourly start. If a Full save fails and a newer Quick arrives from another tab, the open panel can show those statistics for matching players alongside unsaved resource records, keeping the observation times separate.

## Player size filter in v0.14.14

In **Players** and **Favorites**, the optional checkbox keeps players with at least one twentieth of your points. With 20,000 points, you see players with 1,000 or more. Unknown scores are hidden while checked. The filter uses your points from the game page or your ranking row. It is disabled without a complete ranking or a reference score.

The checkbox starts off each time you open the panel. It sends no requests, changes no tribe totals and works with **Within** before distance ranks are assigned. This points comparison cannot confirm attack eligibility.

## Refresh recovery in v0.14.7

All world actions wait for the previous request interval before recording a start. An offline browser, an invalid game page or cancellation during this wait leaves the hour available. An update preserves the existing deadline. A committed collection still counts if it fails or the user cancels.

A network interruption or a 20-second timeout can trigger one additional attempt for the affected public export. Both attempts use the same hourly start and the fixed request limits. Invalid responses, server pauses and cancellations never trigger this retry.

If browser storage fails after a download, **Retry save** can save completed data while the panel remains open. It preserves the observation time, checks for newer data from other tabs and makes no game requests. Closing the panel or starting another world collection discards the pending retry. The offline validation simulates a failed ranking write followed by a local retry and checks the previous snapshot, request count and hourly deadline.

## Fixed request limits in v0.14.5

Both editions wait at least **300 ms between game request starts** and keep **at most three requests in flight** until their responses finish. The panel displays these limits in Settings. It ignores older speed choices and retains other saved preferences. Full rankings can take longer.

**Refresh today** remains a separate manual action during the hourly world cooldown. It shares the same request spacing and respects server pauses. Please confirm whether these personal category reads should count as world collection. The midnight estimate, daily history and updates from scores already visible on the page remain local.

## Compact rankings in v0.14.4

In a complete ranking, **Combined** keeps its percentage visible. Hover over, focus or tap a **Plundered** or **Scavenged** value to see its date and percentage of the player or tribe leader. Only changes appear beneath the score. Scores of zero remain visible and missing scores show a dash.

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

Before review, check the exact file and offline results in the generated `validation.json` and `validation-log.txt`. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/tribal-chronicle-v0.15.0/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/tribal-chronicle-v0.15.0-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
