# Acceptance and approved live releases

| Channel | Contents | Meaning |
| --- | --- | --- |
| `codex/combined-records` | Development source, tests and tooling | Unapproved development/testing work |
| `release/combined-records` | CI-validated development release pointer | Code checks passed; **not game approval** |
| `acceptance` | Readable Library candidates and submission evidence | Preparing or awaiting approval; **not approved** |
| `live` | Only exact versions with recorded game-team approval | Approved only within the recorded scope/conditions |

No script currently has approval evidence, so `live` starts without scripts. Its name must not imply that development code has been approved. The existing marked latest quickbar remains a development/testing launcher and must not silently follow or promote `acceptance`/`live`.

## Prepare a candidate

The [v0.15.0 review packet](submissions/tribal-chronicle-v0.15.0/README.md) pins a commit on the task branch. Building the ZIP leaves both `acceptance` and `live` unchanged. When the owner decides to advance the candidate, verify that the acceptance copy matches the reviewed SHA-256.

1. Make and narrowly validate changes on the task branch. Generate both readable standalone outputs from `src/` with `npm run build`; the Library artifact is `scripts/library/combined-records.js`.
2. Verify the standalone artifact offline. Check same-origin reads, local-only opening, panel controls, isolated preferences, request bounds, complete traversal, cancellation and cache integrity. Confirm that **Made by Simple Geb** appears beside the version in the panel header.

   Check the confirmation for each world collection, including initial loading. Declining must leave the hour available. Verify that both editions share a persistent start limit across tabs and village-count modes. Cancel or time out a pending start, then release the blocked transaction. It must leave the allowance available. After commit, failure or cancellation must still count. Remove an active panel and verify unfinished requests stop. A stale or mismatched saved ranking must prevent Quick Refresh before the allowance is taken. Check the six export paths, server pause handling and preservation of full ranking timestamps. Change a size or distance filter as the countdown expires. Eligible buttons must become usable without reopening the panel. Keep them blocked while another limit applies. The countdown must never start a request. During an upgrade, close the panel while the saved map is loading and simulate a failed map lookup. Confirm that a local retry preserves any remaining wait.

   Try `Retry-After` seconds and dates on ranking, Today and export responses. Check the separate pause countdown across editions and relaunches. Verify that a blocked action leaves the hourly allowance unchanged, the pause stores only its expiry, and a denied storage write still leaves the pause active on the page. Offset the browser clock in both directions and supply a valid response `Date` header. Check the fallback when the header is missing. Delay a pending hourly transaction, introduce a server pause, and compare the results before and after commit. Measure actual start spacing with slow synchronous storage reads.

   Delay the hourly start transaction. Show a login or verification prompt, or report the browser offline, while the write can still be cancelled. Verify that no game request starts and no hour is consumed. Check the same events after commit and verify that the deadline survives.

   Cancel a world refresh during the interval after a Today request. Simulate an offline browser. Confirm that neither consumes the hour. Interrupt one public export and check that only that file repeats once. Reject it with HTTP 429 and verify that no further download starts.

   Open both editions on the same origin. Try Today during Full, Full during Today and two simultaneous Today reads. The second action must make no requests, leave the hourly allowance alone and invite a manual retry. Check Today after a cancellation and during an idle world cooldown. Test Web Locks and the IndexedDB fallback, including loss of the owner.

   Simulate browser storage failures for Full, Quick and map-only operations. Choose **Retry save** and verify zero new requests, the original timestamps, an unchanged hourly deadline and protection of a newer save in another tab.

   Delay the local ranking lookup and verify Full Refresh cannot spend the hour before it settles. Open with only the opposite **Villages** setting cached. Check both directions, the displayed mode, unchanged preference and Quick Refresh eligibility. Simulate a failed ranking lookup, including one after a Quick notification, and refocus the tab. Check that the retry uses only local data.

   Save a newer ranking in a second tab without delivering its update notice. Confirm that the first tab checks the saved records before its next Full Refresh. Switch **Villages** with one saved ranking and then with both settings saved. Give the older Full a newer Quick update. Check that the newest Full protects shared resource records while village counts, history and the Quick roster stay specific to the selected setting.

   Simulate a redirect in a ranking, Today, the extra personal village page and a public export. Verify that no request follows the redirect or retries it. Check the prior records and the committed hourly deadline.

   Include a short page followed by a blank page with Next. Try a previously verified player disappearing from the final page after an earlier repair. Check that the allowance never grows. Resolve a promotion across a short final page whose Next leads to an empty terminal page. Dispute every first-load row and verify that the preview clears.

   After a short page, return a blank page with no further link at an offset the previous Full reached. Check the blank page again before the short one. Try an empty end without contrary evidence. Separately, add a player across a page boundary and omit the previous last player so the count stays unchanged. After confirming the move, verify the final score on the short page. Check that conflicting readings or exhausted checks preserve the saved Full and that any eligible Quick fallback uses the original hourly start.

   Start with 50 saved records. Add a newcomer at rank 50 and return a short second page followed by a blank at offset 50. Confirm the second page first. If the previous last player’s score still fits, verify offset 50 once within the same allowance. Check the fresh score, a confirmed departure and an unresolved ending.

   Start with 74 village records. Add a newcomer and omit player 54 from a group with the same score and rank on the last page. Verify a single reread of offset 50 within the shared allowance when the missing player’s previous positive score matches the tie. Check the fresh record, a genuine departure and an unresolved gap.

   Simulate two separate 24-of-25 pages in one category. Verify each once. Recover both pages, then repeat with stable gaps on both. Omit a previously positive score in a second category. Check every affected category, offset and reason, the dash for an unknown score and the lower bound on its resource total.

   Omit a previously positive record for a player who still appears in another ranking. Keep all pages otherwise valid. Reopen the panel, inspect the saved partial result and verify the unknown score and lower bound. If the check cannot locate the omission, confirm there is no guessed offset. Check that the last complete ranking still supplies history and the Quick roster.

   Return a short interior village page with tied ranks that remain ambiguous after one recheck. Verify the disputed rows stay out of the partial result while the resource rankings finish. Check that the missing village counts stay unknown and the verified resource totals remain usable.

   Return a short opening page twice. Separately, fill a short page on reread but swap two original players’ ranks. Verify that neither disputed page appears in the partial result. Confirm that safe categories finish and an unverified opening page never supplies Today.

   Create a gap on the last page after earlier ties reduced the rank numbers. Check a successful recheck and a persistent omission. Include a legitimate jump after a tie. Confirm that missing scores cannot appear as zero.

   Give three players rank 31. Try 32 and 34 as the next rank, then 33. Only the unexplained jump should require verification. Separately, move a player across a later page boundary after an earlier tie lowered the displayed ranks. Verify one reread of the preceding page and reject any inconsistent repair.

   Give the first player on a numbered page a higher score than the last player on the preceding page. Recheck the preceding page once. Keep the player IDs, order and links consistent and verify that corrected scores restore the ranking. Repeat with conflicting data or no checks left. Confirm that disputed rows cannot enter a complete snapshot.

   Exhaust the shared checks, then return another short interior page. Require ordered, consecutive positions and valid boundaries on both sides before continuing past it. Exclude that whole page from partial results. Break a boundary and check that the affected ranking stops while other safe categories can finish. Verify the usual stops on access failures, broken downloads, cancellation and server pauses.

   Reopen with a saved Full and a newer partial result for the same **Villages** setting. Expect the newer partial result first, even if a later Quick refreshed the statistics. Check the same behavior immediately after an incomplete Full. Save an equally recent or newer Full and confirm that it takes precedence. Switch both ways without requests. Try a partial result alone, the other setting and a failed local save. Check that partial rows never enter the Full or Quick records, history, graphs or comparisons. With only a partial result available, cancel the next load and separately fail its first request. Check that the prior partial rows, time and issue list remain available without reopening or making a recovery request. The original hourly deadline still applies.

   Check coverage against all listed players, including players outside the current page. Give three players known totals of 900, 900 and 600. Give a fourth player only a plunder reading of 950. Verify provisional ranks 1, 1 and 3, with no rank for the fourth player. Expect a minimum of 950 and 3 of 4 verified totals (75%). Withhold leader percentages and changes. Repeat with a missing village count, an explicit zero and no verified totals.

   Exhaust the checks before a short final page. Retain safe readings only in the partial results. Confirm that a duplicate ID, conflicting score or impossible rank never supplies a verified total. Verify the original request limits.

   Open partial results with saved favorites and two players selected for comparison. Check the visible favorites immediately. Keep comparisons unavailable until the complete ranking returns, then check the original selection. Verify no additional game requests.

   Move a player across a page boundary. Check a verifiable recovery and an unresolved change. Only verified rows can appear in the partial view. Confirm at most two verification reads with **Villages** off and three with it on, even when a single category consumes them all. Check for one verification attempt per category and offset, including on transport failure. Confirm that consecutive pages can run close together without holding up other ready categories.

   In a separate run, return HTTP 429 in one category while another triggers Quick fallback. Verify the first export respects the remaining delay and that cancellation stops the wait.

   Retry a failed local ranking lookup by starting a full collection. Verify that a recovered reading protects the previous records. Make the local lookup fail again and confirm that the attempt sends no game requests and leaves the hourly allowance available.

   Reopen after full, quick and map attempts. Check **Settings** and the notice beside a cached ranking after a failure or an attempt with no recorded result. Leave another tab working to verify that unfinished work is labelled accurately. Inspect the shared entry for safe reason codes and HTTP status. Exclude raw responses, player data, URLs and account details. Test with `localStorage` blocked and confirm reopening sends no game requests.

   Pause the village download and the local map write separately during a full load. Check Players and Tribes. The new ranking should be usable while the main status shows **Updating the map…**. Verify that **Complete** waits until the map work ends. Test failure and cancellation as well as a successful save. Reopen to check the ranking, map and hourly wait. After a failed or cancelled map update, leave the panel open until the next eligible start. Retry just the map. Confirm a single village export, the original ranking and comparison dates, a cleared map warning and the new hourly wait. Check a second tab using the same world.

   Finish an older collection after a newer full, Quick or map save. Verify that the newer saved result survives. Cancel at each write’s completion. Check that the panel, saved data and attempt summary agree and any remaining map work stops. Close and reopen the panel on the same page while a save is finishing. Verify that the final summary reaches the new panel.

   With **Villages** off, simulate a login or verification page during the extra Today read. Check for zero further requests, an unchanged ranking and the remaining hourly wait. Repeat with a denied public export. Fail a personal read after a newer native score appears. Verify the total and the unchanged saved row. Compare a search with a Player column filter that selects the same people while distance is active. Check ties and apply a Rank filter without renumbering the results.

   In **Players** and **Favorites**, check the size filter at, below and above one twentieth of the viewer’s points. Try an unknown player score, the viewer’s ranking row as a fallback and an incomplete ranking. Combine with **Within** and open partial results. Confirm the filter pauses, then returns with the correct distance ranks on an eligible complete ranking. Check unchanged tribe totals, then reopen. Confirm no request, saved preference or claim of attack eligibility.

   Check HTTP 206 and Content-Range responses on ranking and Today pages. Include an empty Content-Range header on an export. Contrast an empty, closed ranking table with an HTTP 200 response cut off at its header, including during an adjacent boundary check. Truncate a page containing players inside its navigation table. Confirm that it cannot replace a complete ranking. Stall rejected-body cleanup partway through an attempt. Verify the original 20-second deadline, caller cancellation, error reason, normal pacing and request cap. Verify hidden digits, mixed thousands separators, line breaks and valid native formatting on live and parsed pages. Simulate a player entering the ranking mid-load and verify the neighbouring records. Check a short first page, an empty page followed by players and a verification prompt before and during collection. Verify comparison dates when only records have a reference, when the nearest statistics have no matching player and category, and when a matching value is zero. Remove or damage a compact history entry and verify the actual fallback date, including when no current statistics are available.

   Keep a saved ranking in one village-count mode. Return an empty first page twice for a previously populated category. Try an early end after the first page or a short page, followed by new players at the next offset. During the recheck of an interior page, move an original player after the successor was read and leave the boundary inconsistent. Verify that none of these cases can replace the saved ranking. Repeat with stable ranks and a genuine end.

   On a first load and when first enabling **Villages**, return an empty first page with a Next link to offset 25. Verify that offset 0 is read twice before advancing or using the page for the preview or Today. Try a full valid replacement, a short page, changed navigation, invalid ranks, reversed scores and duplicate players. With two blank reads and the same link, accept an empty category only if offset 25 is empty. With no previous positive records and no link, check that the script adds no request.

   With 75 previous positive records, return a full page at offset 0 and an empty page at 25 that links to 50. Confirm the script rereads 25 before requesting 50. Try a full valid replacement, a second empty response, a changed link, a duplicate player and invalid ranks or score order. Check that failed recovery keeps the last complete ranking and any eligible Quick fallback uses the original hourly start.

   Repeat the linked empty page check on a first load, with a shorter previous ranking and when enabling **Villages** for the first time. Verify the same request order. When there is no prior evidence of players beyond the page, try an empty or short recheck with an empty next page, then with new players there. Check that the script verifies the ending and never saves a gap. Verify the shared recheck and request limits.

   Return a short or empty final page below the previous count. Also omit an interior rank on a short final page with no saved ranking and with a growing ranking. Try a transient gap, a stable shorter response, a changed player rank and an earlier recheck in the same category. Include a short page with an empty successor. Add a newcomer and omit the previous last player so the count and rank sequence look complete. Try both a recovered positive score and a genuine departure from every category. Verify the shared allowance and at most one recheck per offset in each category. Omit a positive record for a player who still appears in another ranking. Confirm that the last complete ranking stays intact and any eligible Quick fallback uses the original hourly start.

   In offline tests, omit the last player for each final page size from 1 through 25. For the one-player case, have a full page link to an empty final page. Try a missing positive score below and tied with the preceding page’s last score. Confirm that the panel can reread the linked page once. Remove the link while keeping the count unchanged and check that this rule sends no request beyond the full page.

   Check the reading count and storage estimate for the displayed mode. Confirm that tab updates still reach this mode when the next selected setting has no ranking. Switch modes and back with a newer unsaved result. On disposable synthetic history, decline and then confirm **Clear older history**. Check for the latest retained Quick scores from another tab. Verify that deleted comparisons disappear even if the other tab cannot reread storage. Preserve the current full ranking, other mode, map, Today and cooldown. Queue a cleanup during a full refresh. Simulate a failed reread and verify the newly saved comparison after refocusing the tab. Check that compacting a mix of score categories retains sparse coverage, including zero, within 256 readings per mode.

   Close the initiating panel while confirmed cleanup commits. Verify the notice reaches other supporting tabs. Simulate a failed full save and confirm cleanup is available for older saved history. Verify it retains the latest saved full and Quick readings and leaves the unsaved result on screen without repeating the collection. Switch modes to confirm that the warning follows the unsaved result. Save another full ranking and check whether the most recent valid preceding reading is saved or in memory. Reopen to confirm that only persisted history remains.

   Verify the red title, Today and Rankings bars, the light comparison controls, sort arrows and active filters. Check the collapsed Today total, refresh cooldown and disabled controls. Open player history and verify that the summary retains its own table colors.

   Check long names in Players, Favorites and Tribes. Try a centered game column in a wide window and a narrower window with a sidebar. Verify the panel stays readable when zooming, switching pages and opening a player chart. The surrounding game layout should keep its original width.

   Collapse **Today’s resources** and reopen the panel. Verify the total and **Refresh today** remain available. Change columns on Players, Favorites and both tribe tables. Check paging, sorting, filters, Biggest gains, an expanded player chart and an expanded tribe. Verify **Show all** affects only the current table. Repeat at a narrow width and verify no layout action makes a game request.

   With distance enabled, switch active villages on the same page. Confirm that the displayed origin and distances change without a request. Remove the selected continent from the test map. Verify that the filter resets and the map save still reports its actual result. Sorting, paging, filtering and changing comparison periods must stay local. Try clicking a header directly after editing the radius and paging back from a stacked layout. With distance disabled, change villages and verify the current page and next click. Fail a map refresh while switching villages and verify the cached rows reorder correctly. Check that profile links follow the active village across an unrelated URL change and a relaunch. Check the URL fallback when the village ID is missing. Change tribes as the same player, then leave the tribe. Check the highlight and tribe jump.

   Keep the page on the previous server date. Try a complete Today reading for the new day and one split across midnight. Reject the mixed-day result without writing it to the cache or history. Check that the stale scores and estimate stay hidden until the page date catches up. Return an older response against a valid newer saved reading. Confirm the newer reading survives and no automatic request starts.

   Compare two complete Today readings on consecutive server days. Confirm that a noon reading projects twice its current resources, a reading before 01:00 has no estimate and a missing day stays missing. Verify the count in the seven-day average. Clear personal history and check that Today and the world allowance remain available.

   Keep a player graph open while changing the native Today score and server time. Check that Today and the estimate update in place with Points or Scavenged selected. Verify that no request starts and the saved complete reading stays unchanged.

   Open two tabs before saving Today. Save a complete reading in one and change the visible category score later in the other. Fail or cancel Refresh today in the second tab. Check that the display and estimate retain the newer score while local history still contains the complete reading.

   Select **Tribes → Performance**. Check signed changes, the staying member average and the join and exit lists with a player absent from the resource ranking. Verify separate OD coverage and village ownership, including internal transfers. Check older caches, a missing map, cleanup and a new Quick reading. Switching tables must leave the hourly allowance untouched.

   Check the star to the left of the rank number, including when comparison checkboxes are visible. Star a player, reopen and check Favorites in both editions. Change world or account and verify isolation. Confirm the temporary list when sitting. Test removal from a second tab. Apply the distance and tribe filters to Favorites and inspect world ranks.

   Check Biggest gains with positive and negative changes, ties, recorded zeroes, missing comparisons and a new player. Sort Tribes and return to Players or Favorites. Check that the gains metric and leading player are unchanged. Sort a player column to return to current values. Select up to five players across pages, including yourself. Confirm that one graph shows each selected player at the correct times, keeps gaps and reacts to a legend click. Hover or tap consecutive points and navigate with the arrow keys. Check gains, losses and unchanged scores. The first point and the point after a gap have no change. With both graphs open, change the metric and range from each graph. Add another player and check that the existing players keep the same period and changes. These actions must make no game requests or change the hourly allowance.

   Select ODA and 7 days, then open a second player. Check the metric, date range and the second player's own data. Repeat after changing pages and after switching to Tribes and back. Close and reopen the whole panel to check that Points and 24 hours return.

   Check that the graph icon comes before the player name and initially opens on 24 hours. With a single score, verify one marker with the measured value, no trend line and unavailable changes. Verify that a second reading adds a line starting from the first value.

   Open a player graph in distance order. Confirm that world rank, the active metric, comparison dates and gaps reflect the saved snapshots. Switch players during a pending read and close the expansion with Escape. Check both panels at small widths and verify zero added game requests.

   Reopen the panel with the same game origin, world, player and verified server day to check Today restoration. Vary each independently. An account-sitting URL or unavailable player identity must prevent both saving and restoring. Check that the initial native page cannot overwrite restored scores and a same-day score change affects the display only. Confirm that different days stay separate and no personal score enters public history or tab messages. Reopen an unchanged native score after advancing the clock or selecting another category. Check its time and category. Test a placeholder at opening, midnight, a queued change during cancellation and an account or sitter change. Try saving a delayed response with one category older than a reading saved by another tab. Test failure and cancellation with unsaved same-day values. Check that restored selections and category changes cannot relabel a score or assemble a full row from fragments. After a player or sitter change, verify that highlights and ownership labels disappear, profile links and the self jump are disabled and the old native score cannot be replayed.

   Close the panel on a native placeholder. Let the score appear, then switch accounts before reopening. Check that the score stays hidden. Change several categories during a personal read. Verify the latest eligible change for each on the displayed complete row, while only complete reads enter storage.

   Leave a valid date and an unready clock on the native page. Reopen after midnight and confirm that the old score stays hidden. Try known historical labels alone and beside localized current scores. Simulate an older panel saving a conflicting personal reading in the same server second before the new panel finishes. Check the saved row and display. Record any unverified languages and the remaining risk of simultaneous storage writes.
3. Update [the candidate notes](script-library-review.md) and record version, acceptance commit, artifact SHA-256, build/check commands and results. Mark unknown or untested items explicitly.
4. Put the candidate and evidence on `acceptance`; freeze the exact artifact for submission. Changing code afterward creates a new candidate/hash that needs review.
5. Read the full Beta zz1 submission guidelines, request any necessary testing permission, and record compatibility/performance evidence before describing those gates as complete.

Both editions enforce at least 300 ms between game request starts and at most three concurrent requests through body completion. Check that old speed choices cannot change either limit. Confirm with reviewers whether the pace, pagination, batching and retries are acceptable and whether manual personal reads can remain independent of the world cooldown.

The in-game Script Library Rules were read on Beta zz1 on 3 December 2026. They explicitly prohibit collecting world data more than once per hour. Both editions share a persistent start limit across tabs and ranking modes, including failed and cancelled collections. Reviewers still need to assess request spacing, concurrency, batching, personal-page reads and total volume. The historical [v0.10.7 evidence](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/blob/acceptance/docs/submissions/combined-daily-records-v0.10.7/README.md) records the earlier fixed 300 ms/3 profile. Author licence acceptance and final submission remain manual steps.

Generate and narrowly verify the candidate after changing shared source, edition configuration or version:

```sh
npm run build
npm run check
node --test tests/library-artifact.test.cjs
sha256sum scripts/library/combined-records.js
```

Run the relevant source regression checks too. Commit both generated files with their source and evidence; `npm run check` rejects stale outputs. Library-only build/check convenience commands remain available. See [development structure](development.md).

## Submit without implying approval

Use the Beta zz1 in-game submission route. A useful submission message is:

> **Tribal Chronicle — v[version]**
>
> Author/contact: [creator and contact route]. Candidate commit: [SHA]. Artifact: [path and SHA-256].
>
> This read-only script combines personal best-ever scavenged and plundered resource records, with player/tribe rankings, optional village details, Today values and local snapshot comparisons. Record dates may differ; tribe totals cover listed contributors.
>
> Game requests stay on the same origin. A redirect stops collection without a retry. A full collection traverses the selected native rankings and reads up to six public map exports. Quick Refresh reads six exports for a saved roster. When ranking checks fail, Full Refresh can use those same six exports for a saved roster in the same village-count mode under the original confirmation and hourly start. Any outstanding HTTP 429 retry delay still applies. Please confirm this fallback is permitted. After the shared checks run out, a verified boundary can allow collection to continue past a short page for partial display. The browser can retain the latest partial result separately per game origin and village-count setting in IndexedDB. It stays outside Full, Quick and history. A failed or cancelled load leaves the prior partial result available until a usable replacement arrives. Switching views uses no requests. A map-only refresh reads the village export. Each prompts for confirmation and shares one hourly world limit. Opening the panel can restore the latest complete Today reading for the same world, player and verified server day without requesting game data. Both editions allow one active collection per game origin across participating tabs. Refresh today can read up to three category pages during the cooldown once the other collection finishes. Please confirm whether these personal reads count as world collection. Game requests start at least 300 ms apart with up to three in flight. Each ranking category allows 10,000 pages in native order including an adjacent boundary check where needed. All categories share two extra verification reads, or three with village counts enabled. They can check short pages, unexplained rank jumps after ties, overlapping players and out-of-order scores between neighbouring pages. A short opening page or a disputed replacement can stop the affected ranking while others finish. A missing positive record for a still-listed player can also leave verified rows available separately. A category may use several reads at different offsets. Each check has one attempt under the original hourly start. Please confirm whether sharing the reads and favouring adjacent page pairs are permitted. Other ranking and Today reads allow two retries. A network interruption or timeout permits one retry per affected public export in the same collection. Retry save only repeats local writes. All attempts have a 20-second deadline.
>
> If a collection ends with usable partial results newer than the matching complete ranking, the panel shows them first. Provisional ranks compare known resource totals and coverage counts those totals among listed players. After an earlier confirmed gap and exhausted checks, the partial view can include observed scores from a short final page that passes position, identity and score checks. The saved Full remains separate and supplies the Quick roster. Switching views uses no requests.
>
> Public history and settings stay local. Players can review comparison dates and confirm removal of older comparisons for a selected world and village-count setting. Both editions share the latest complete Today reading locally per game origin, world and player. The script skips saving and restoring this reading on account-sitting URLs and when player identity is unavailable. A separate local database keeps the last complete personal reading per hour for today and 30 prior server days. Players can clear that log independently. Individual player charts read existing public history. Include retention and privacy details, failure behavior, the checks performed, authorized runtime results and any remaining compatibility limits.
>
> Please confirm the request/batching profile, compatibility expectations and any market-specific conditions.

Do not include private game HTML, session URLs, credentials or private support conversations without permission.

## Promote only after approval

Before a script is added to `live`, record:

- Script name, approved version and exact artifact SHA-256.
- Acceptance/source commit identifying the submitted bytes.
- Approval reference, decision date and applicable market/world scope.
- Reviewer conditions, accepted request limits and any expiry/review requirements.
- Owner authorization and a reviewed promotion containing those exact approved bytes.

Promotion is manual. CI success, publishing a development release, opening a PR or copying a branch does not approve or promote a script. Do not merge or publish altered bytes under an existing approval; prepare a new acceptance candidate and follow the team's update process.

Keep the development bootstrap and panel-update protocols available for existing development users. Never relabel that channel as approved or use it to bypass the `live` promotion gate.
