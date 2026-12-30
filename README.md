# Simple Geb’s Tribal Wars scripts

Simple Geb builds **Tribal Chronicle** for tracking player records, tribe performance and daily resources.

Project home: [blagagrobert-cell/SimpleGeb-s-TW-scripts](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts).

## Release channels

- **[acceptance](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/acceptance):** Library candidates being prepared or reviewed; not approved.
- **[live](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/live):** only exact versions with recorded game-team approval. No scripts are approved yet, so this channel starts empty of scripts.
- **Development:** the existing task branch, quickbar and `release/combined-records` pointer remain an unapproved development/testing channel. Passing CI does not mean game approval.

The [approval workflow](docs/approval-workflow.md) explains candidate freezing, evidence and manual promotion. A candidate is never promoted to `live` automatically.

The [v0.15.0 submission packet](docs/submissions/tribal-chronicle-v0.15.0/README.md) identifies the exact Library file on this branch, its checksum and offline validation. Build the ZIP with `python3 tools/prepare-submission.py`. The acceptance launcher still follows the separate `acceptance` branch. Live testing, licence acceptance and submission remain pending.

## Tribal Chronicle

**Tribal Chronicle** is the new name for **Combined daily records**. Existing quickbar entries still work with their saved names and URLs. Favorites, display settings, world snapshots, personal history and the hourly cooldown use the same local storage as before.

For each player, Tribal Chronicle adds their best-ever single-day **resources scavenged** record to their best-ever single-day **resources plundered** record, then ranks players by the total, descending. These records may have been achieved on different dates. This does **not** show resources earned together on one day.

Example: scavenged record 1,200,000 + plundered record 800,000 = combined record 2,000,000.

The script is designed for worlds using the standard Tribal Wars in-a-day ranking layout. It uses the world and game context where it runs; there are no fixed world, village or player IDs. A world without scavenging, or an unrecognized page layout, should produce an explanatory error. Compatibility with every world, language and future game version has not been live-verified.

### Status and use

**Development candidate — not approved for live game use or listed in the Script Library.** Follow your market’s current rules; do not assume public source code grants permission to run it. Development checks use offline sanitized fixtures.

The development script is `scripts/combined-records.js`. The standalone Library candidate is `scripts/library/combined-records.js`. The Library uses separate preferences and excludes the development launcher and updater. Both editions wait **at least 300 ms between request starts** and allow **up to three simultaneous requests**. These fixed limits still need reviewer confirmation.

In an authorized development or review environment, open **Rankings → In a day**. The panel restores your saved ranking and, when available, [your latest complete Today row for the same server day](#your-resources-today). Neither edition fetches game data on opening or polls the game. Choose **Full Refresh** for fresh world rankings or **Quick Refresh** to update public statistics and the map for a saved ranking. These actions share one hourly allowance with map-only refreshes. [Choose a refresh and comparison period](#saved-world-rankings-and-refresh).

The combined total is a loading-time snapshot, since records can change while pages are loaded. A player absent from a category is assigned zero only after that category has finished loading. Equal totals share a competition rank (1, 1, 3). The table retains each source record’s date.

Your own row and other members of your current tribe use the native game highlighting when current-player information is available.

### Acceptance quickbar — latest candidate

Name a separate quickbar entry **Tribal Chronicle — Acceptance**, paste this entire line into its URL/script field and save it once. Open **Rankings → In a day** before clicking it.

<!-- acceptance-launcher:start -->
```javascript
javascript:(async function(){if(document.getElementById('sg-combined-records')){alert('Close the existing panel before loading latest acceptance.');return;}if(window.__sgAcceptanceLoading)return;window.__sgAcceptanceLoading=true;var c=new AbortController(),t=setTimeout(function(){c.abort();},20000),s;try{var r=await fetch('https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/acceptance?launch='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:c.signal});if(!r.ok)throw Error('GitHub HTTP '+r.status);var d=await r.json();if(d.ref!=='refs/heads/acceptance'||d.object?.type!=='commit'||typeof d.object.sha!=='string'||!/^[0-9a-f]{40}$/.test(d.object.sha))throw Error('Invalid acceptance reference');clearTimeout(t);if(document.getElementById('sg-combined-records'))throw Error('Close the existing panel first');await new Promise(function(resolve,reject){s=document.createElement('script');s.referrerPolicy='no-referrer';s.crossOrigin='anonymous';s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+d.object.sha+'/scripts/library/combined-records.js';s.onload=resolve;s.onerror=function(){reject(Error('CDN script could not load'));};document.head.appendChild(s);});}catch(e){alert('Acceptance loader: '+(c.signal.aborted?'GitHub request timed out':e.message));}finally{clearTimeout(t);if(s)s.remove();window.__sgAcceptanceLoading=false;}})();void(0);
```
<!-- acceptance-launcher:end -->

Each launch resolves the current `acceptance` commit through the public GitHub API and loads that exact commit's `scripts/library/combined-records.js` from jsDelivr. It avoids branch-CDN cache delays and never falls back to an older bundled version. Close the existing panel or reload before launching to adopt an update; an active panel is never replaced. Repeated clicks while loading share the current attempt. API/network/rate-limit or CDN failures show an alert; the game must permit these external hosts.

This external launcher is only for acceptance testing. The standalone Library submission file remains free of external loading/updating code. For a reproducible test of v0.15.0, use the pinned file in the review ZIP. The acceptance launcher follows only the version published to that channel.

### Quickbar installation and use

Use this launcher only in an environment where the Tribal Wars team permits development testing. It does not grant Script Library approval.

1. Open your world's quickbar editor and add a new script/link entry.
2. Name it **Tribal Chronicle**.
3. Paste the entire single line below into the entry's URL/script field, including `javascript:`, and save it.

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@ff342bffdeadfd80cdc9e9c68d77b7da5ae69382/scripts/combined-records.js?sg_latest=1';s.onload=function(){s.remove();};s.onerror=function(){s.remove();alert('Script could not load. The game may block this external host; do not disable browser security controls.');};document.head.appendChild(s);}());
```

4. Close any existing script panel, then click **Tribal Chronicle** on the world you want to inspect. If you are elsewhere, it redirects to **Rankings → In a day**, preserving your village and sitter context. After that full page reload, click **Tribal Chronicle** again to open the panel. If already on In a day, the panel opens immediately without changing the category or page.
5. Select **Load rankings** to collect the first full ranking. On later visits the saved table appears automatically. Choose **Quick Refresh** for player statistics, tribe performance and the map, or **Full Refresh** to rebuild the underlying resource rankings too. Check the scope in the confirmation before starting.
6. For a full load, keep the panel open while it says **Updating the map…**. You can already browse the ranking. Wait for **Complete** and check for a map warning before closing. The table shows players in descending combined-total order, with each record's original date. Use **Prev** and **Next** to browse the results, or enter a page number and click **Go**. The **Per page** selector offers 25 (default), 50, 100, or 250; changing it returns to page 1.

**Cancel** stops loading; **Close** removes the panel. Reloading the game also removes it, while the quickbar entry remains available for another run. Loading must finish for all selected source rankings before a complete ranking is saved. A first-load preview is explicitly incomplete.

This is the recommended **latest-version launcher**. Its loader file is immutable, while `sg_latest=1` makes it resolve the newest validated release on every launch. It avoids branch-cache delays. Install it once; routine updates do not require changing this saved entry.

To adopt an update, **close the existing panel and launch again**, or reload the game before launching. An open panel keeps running its current code; the launcher does not interrupt an ongoing ranking load to replace it.

The panel header shows **Made by Simple Geb** beside the running version, for example **Tribal Chronicle v0.15.0**. The version identifies the loaded code. The freshness indicators show when the displayed data was collected.

Use **Update** in the header to check the latest validated release. It reports **Already latest** when the version matches, or replaces the idle panel and reports **Updated to v…** after a successful update. Checks and failures appear beside the button. Updates are disabled while rankings or Today values load; loading actions are locked during an update. A failed update keeps the existing panel. This explicit action uses the same public GitHub release ref and immutable CDN host, including when you originally launched a fixed version.

The saved URL loads a small bootstrap in the readable script. The bootstrap checks the public GitHub release ref, validates its commit ID, and loads a standard immutable jsDelivr script without eval. The release pointer advances only after tests and an exact CDN/source byte comparison pass. It never silently falls back to bundled old code when lookup fails. GitHub lookup uses no credentials, game/account context or referrer; it is not polling and does not change ranking request settings.

**If updating works only until reload:** Update replaces the open panel, not the URL saved in your quickbar. An old fixed-version entry will reopen that version; a branch-based entry can still serve old code from the CDN. Replace either with the recommended launcher above once. No in-page update can rewrite an old immutable file or force a branch cache to expire.

The public GitHub API allows [60 unauthenticated requests per hour per IP](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api); opening an existing panel makes no update lookup, and overlapping launches share one lookup. A blocked API/CDN request, rate limit or unsupported response produces a visible error. The game must allow both GitHub API access and the CDN script under its security policy. This hosted route is separate from direct standalone execution and Script Library submission.

Maintainers: preserve the `codex/combined-records` bootstrap channel and its saved URL, plus the CI-managed `release/combined-records` pointer. Publishing uses immutable byte verification and a non-forced pointer update, rather than a branch-cache purge. Preserve bootstrap compatibility across releases. Do not merge this PR without owner review.

#### Existing branch-based launcher

Existing branch URLs remain supported. They may wait for a cached pre-bootstrap copy to expire before automatic resolution starts; a timestamp does not bypass that cache. The recommended launcher above avoids this delay. [jsDelivr branch-cache limitation](https://github.com/jsdelivr/jsdelivr/issues/18491#issuecomment-1546728124).

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+encodeURIComponent('codex/combined-records')+'/scripts/combined-records.js?v='+Date.now();s.onload=function(){s.remove();};s.onerror=function(){s.remove();alert('Script could not load. The game may block this external host; do not disable browser security controls.');};document.head.appendChild(s);}());
```

#### Optional fixed version

To keep **v0.9.9** fixed, use this unmarked immutable launcher instead. It intentionally reopens v0.9.9 after a reload, even if you updated the panel temporarily. Close the existing panel before launching it:

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@ff342bffdeadfd80cdc9e9c68d77b7da5ae69382/scripts/combined-records.js';s.onload=function(){s.remove();};s.onerror=function(){s.remove();alert('Script could not load. The game may block this external host; do not disable browser security controls.');};document.head.appendChild(s);}());
```

The fixed-runtime option omits `sg_latest=1` and does not receive automatic updates. Use the recommended marked loader for latest-on-reload behavior.

If loading fails, check the error message. A CDN/network error or browser content-security restriction may prevent the launcher from running; do not disable browser security controls. An unavailable category or unsupported game layout can prevent a complete ranking. If your account has no quickbar editor, this installation method is unavailable for that account. If collection stops on a pagination error, report the full panel message: it includes the category, collection/discovery phase, offset and row count without account tokens. Browser-extension messaging errors and blocked ad requests may be unrelated to the script.

The player table starts with **Rank**, **Points**, **Player** and **Tribe**, followed by resource records, villages plundered and four opponents defeated scores. Hover over, focus or tap an underlined record to see the date it was achieved. Press Escape to dismiss the date.

The repository must be public for this hosted launcher to work. A private repository returns 404 to anonymous loaders. The game can still block the CDN host or quickbar execution under its [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src); this launcher does not bypass that policy. If blocked, use the game team's approved Script Library/testing route.

### Saved world rankings and Refresh

Choose the refresh that answers your question. A full collection is needed before you can update the statistics of a saved player list.

| Action | What it reads | What changes |
| --- | --- | --- |
| **Load rankings** or **Full Refresh** | The complete scavenging and resource-plunder rankings, optionally villages plundered, and up to six public exports | Updates records, ranks and tribe membership on a complete load. An incomplete load can show newer verified results separately. Also collects player statistics and the village map when eligible. |
| **Quick Refresh** | Six public exports only | Updates player scores, tribe performance and the map. The original resource ranking keeps its full-load date, membership and ranks. |
| **Map → Refresh continents** | The public village export only | Updates continent and distance filters. The saved records and player statistics keep their dates. |
| **Refresh today** | Up to three personal category pages | Updates your personal Today row independently of world collection. |

**One world collection per hour.** The panel asks you to confirm what it will read. Declining, cancelling before the browser records the start, or timing out before that point leaves the hour available. Once the browser records the start, the wait survives cancellation, failure and reload. Both editions, all tabs and both village-count settings share the same limit for this world.

The panel waits for the previous request interval to end before it records a world start. If you cancel during that wait, or your browser reports that it is offline, you can try again immediately. Installing a new version keeps the existing deadline.

**One refresh at a time across tabs.** If another tab is collecting data for the same world, wait for it to finish and try again. A blocked click sends no requests and uses no hourly allowance. Once the collection ends, **Refresh today** works during the remaining world cooldown, subject to server pauses. Close and relaunch older panels in every tab so both editions use this protection.

**Retry save** appears if the browser cannot store a completed ranking, statistics update or map. Free some browser storage if necessary, then use the button while the panel is still open. It saves the original reading locally, even during a cooldown or server pause. It sends no requests. Closing the panel or starting another world collection discards the pending retry.

The hourly countdown shows when you can start another collection. On upgrade, the script checks older saved rankings and the map once, including if you closed a previous version while its map was loading. If the browser cannot verify the last refresh, switch back to the tab or reopen the panel to retry the local check. When the wait ends, eligible refresh buttons become available even if you change filters as the countdown reaches zero. The panel never starts a request automatically. **Refresh today** uses no world allowance. The proposed treatment of personal reads, request volume and batching still needs reviewer confirmation.

**Server pause** is a separate countdown. When the game sends a valid **Retry-After** delay, wait until it expires before starting another collection, including **Refresh today**. If the delay is a date, the panel uses the response’s **Date** header when valid. A pause detected while the browser can still cancel a pending start leaves the hour available. An already recorded start still counts.

Both editions share just the pause expiry time in this game origin’s `localStorage`. If storage is unavailable, the current page remembers the pause. Neither timer starts a collection.

Open **Settings** for the most recent full, quick or map refresh attempt. You can see its time, last recorded step or result and a short reason, including the HTTP status when available. When you reopen a cached ranking after a failure or an unfinished attempt, a notice appears beside it. **No recorded result** can mean another tab is still working. If a save finishes while you close and reopen the panel on the same page, the reopened panel can show the final result.

Both editions share one summary per game origin in `localStorage`. When a full save fails, the summary includes the **Villages** setting. Switching to a different saved mode hides the warning beside the ranking. The latest attempt stays in **Settings**. Saving the summary is best effort. It excludes raw responses, player data, URLs and account details. It cannot reconstruct earlier incidents.

The panel gives separate freshness information for **records**, **statistics**, **map** and **Today**. Green means collected less than an hour ago, amber means one hour to under one day, red means at least a day, and grey indicates unavailable data. These ages describe collection times in this browser. A recent Quick Refresh does not mean someone’s resource record or tribe has been checked again. Public exports can lag the game or update at different times. Relative dates such as “yesterday” refer to the full ranking's collection time.

Before every full collection, the panel checks the latest complete rankings in this browser. This protects records even if a tab missed an update from another tab. It keeps separate rankings for each world and **Villages** setting. If only the other setting has a saved ranking, the panel can display it on opening. Your choice for the next Full Refresh stays unchanged. Check **Villages on** or **Villages off** beside the load time to see which ranking is on screen.

Where supported, tabs share update notices through BroadcastChannel. An older collection that finishes late cannot overwrite newer saved rankings, statistics or map data. If a local ranking read fails, returning to the tab retries the lookup without contacting the game. If the panel cannot read the saved rankings before a full collection, it stops before using the hour. A tab can receive updates for the displayed ranking even when the selected setting has no data. If a save fails, the open panel keeps the newer result when you switch settings and return. The save warning follows the result it belongs to. Closing the panel discards unsaved results.

Returning to a tab rechecks the local hourly allowance. World collection needs working IndexedDB. Personal Today readings stay separate from public history and tab notifications. Clearing site data or browser storage eviction may remove the history.

If a page comes back short or a player moves between pages, the panel can check the affected pages again during the same Full Refresh. The last complete ranking stays available. With **Villages** off, the two resource rankings share **two extra reads**. With it on, all three rankings share **three**. A single ranking can use more than one of those reads at different offsets. Each page can be rechecked only once.

For example, if two scavenging pages each show 24 of 25 players, the panel can recheck both. A replacement must account for the original players and keep the same Next link. Two incomplete readings can fill an interior page only if they agree on the records they share and account for every position between the neighbouring pages.

If the last player on one page also appears first on the next, the panel can recheck the previous page once. Earlier ties may put the displayed ranks behind the row numbers. The panel accounts for that difference when checking whether one player moving into the page explains the overlap. It still needs consecutive ranks and strictly descending scores across the affected pages.

If the first player on a numbered page has a higher score than the last player on the previous page, the panel can recheck the previous page once. It accepts a correction only when the same players appear in the same order, the page links agree and the scores now fit across the two pages. If the scores still conflict, the ranking stays incomplete.

On a first load, an empty first page with a **Next** link can get one recheck before the panel follows the link or uses that page for the preview or Today. This also applies when you first enable **Villages**. A replacement with players must be full, with the same link, valid numbered ranks, scores in order and no duplicate players.

If a page is empty but still links ahead, the panel can check it again, even when the previous page was short. If players return, the panel verifies the preceding short page too. This works on a first load, when a ranking grows and when you first enable **Villages**.

A full replacement must keep the same link, with valid numbered ranks, scores in order and no duplicate players. If the previous ranking showed players beyond that page, a full replacement is required. Otherwise, an empty or short reply can mark the end only after the panel checks the next page for missing players. An unresolved gap leaves any saved ranking intact. Quick Refresh can still update statistics and the map when eligible.

A short page can also lead to a blank page with no further **Next** link. If the last complete ranking had players at that offset, the panel checks the blank page first. If players return, it checks the short page too. If the blank page was beyond the previous ranking, fixing the short page can still reveal a missing player. The panel can then recheck the blank page if the player’s earlier score fits at the bottom. A blank page can still mark a genuine end when there is no evidence of missing players.

A newcomer can hide the loss of another player by keeping the count unchanged. The panel can recheck a short last page once if the missing player’s previous positive score fits at the bottom or matches a group sharing the same score and rank higher on the page. This uses the same allowance, even after checking a move across pages. Only a fresh reading can restore a score.

Tied players can share a rank, so the number of players can exceed the last rank shown. The panel checks for jumps in the final page’s ranks that the ties cannot explain. If a record is still missing after the check, its score stays unknown. For example, after three players share rank 31, the next rank can be 32 or 34 depending on how ties are counted. A jump to 33 needs checking.

### When a Full Refresh is incomplete

If the panel can verify some records, it shows the newer **partial results** automatically. Your last complete snapshot stays available. When you reopen the panel, it compares record collection times for the same **Villages** setting. A newer Quick Refresh updates public statistics without making older resource records current.

**Coverage** counts listed players whose combined total is known. For example, 98 verified totals among 100 listed players gives 98% coverage. More players may be missing entirely, even at 100%. A missing village count has no effect on a resource total.

**Provisional ranks** compare only players with known scavenging and resource-plunder scores. Equal totals share a rank, so two players tied for second are followed by fourth place. Search leaves combined ranks and coverage unchanged. With **Within** enabled, the panel ranks matching players by distance and still leaves incomplete totals unranked. A known zero counts. A dash means unavailable. A missing resource score leaves the player unranked and **≥** marks the minimum total. For example, 600 plundered with an unknown scavenging score gives **≥ 600**.

Expand **ranking issues** to see each affected category, the reason and the page offset when known. A missing rank identifies a known gap. A skipped page or early stop can leave an unknown number of records missing.

With both views available, use **View complete ranking** for the last complete snapshot, then **View partial results** for the newer readings. Switching uses no requests or hourly allowance. Both editions try to save partial results separately for each game origin and **Villages** setting. A newer complete ranking retires the corresponding partial result. If local storage fails, the new partial result may be available only until you close the panel.

If the panel runs out of rechecks, it can still follow the game’s links past an interior page that is one row short when the ranks, scores and player IDs on both sides confirm where to continue. It leaves out the unchecked page. After a confirmed gap in that ranking, the panel can keep the observed scores on a short final page if it can verify their positions, identities and order. Neither case produces a complete ranking.

A tie, a persistently short opening page or a change of position during a recheck can make a page impossible to verify. The affected ranking can stop while healthy categories finish. For example, a disputed **Villages** page can leave village counts unknown while both resource rankings finish.

If a later load fails or you cancel before a usable replacement arrives, the panel keeps your previous partial result available. You can still see it even if you have never saved a complete ranking.

Partial results omit leader percentages. They never supply a player list for Quick Refresh or a baseline for history, graphs or comparisons. A successful Quick fallback can add fresh statistics for matching players. If it fails, those columns show dashes.

**Favorites** immediately shows starred players among the verified rows. **Compare players** stays unavailable in partial results. Your previous selections return with the complete ranking.

If a player still appears in one ranking but a previous positive record disappears from another, the panel keeps the last complete ranking and tries to save the verified rows separately. The missing score stays unknown even if every page looked full. The panel omits the page offset when it cannot identify where the record disappeared. A zero shown by the game is valid. Players who leave all rankings can drop off the list.

To detect missing scavenging and plundering records, the panel uses the newest Full snapshot across both **Villages** settings. A later Quick Refresh only updates statistics and the map. Village records, comparison history and eligibility for Quick Refresh stay separate for each setting.

If the ranking is incomplete, **Full Refresh** can still run **Quick Refresh** for the saved player list in the same **Villages** setting. It uses the original hourly start to update points, OD, tribe performance and the map. Only a verified full ranking can replace the resource records. Cancellation, access failures, server pauses and broken downloads stop collection. Settings shows the outcome even after reopening.

If a Full save failed in this tab, newer Quick statistics from another tab can still appear for matching players. The open panel keeps its own resource records and marks them as unsaved.

Ranking and Today reads reject partial HTTP responses, hidden digits, mixed thousands separators and numbers split across lines. The game’s usual separator spans still work. Unresolved duplicate players, malformed offsets, impossible ranks or unfamiliar status rows stop a ranking load. An empty ranking table must have a closing tag in the response. A page listing players also needs a complete navigation table. A download cut off at the header or inside pagination cannot replace the last complete ranking. Properly closed header-only tables and recognized English empty-list messages still work.

**Quick Refresh** needs a saved, nonempty player list for the selected **Villages** setting. It checks that the saved ranking is still current before using the hour. If the selection has no matching data, switch back to the saved mode or use **Full Refresh** when eligible. A failed download or a set of exports without a single score for the listed players leaves the saved statistics intact. If the browser saves statistics but cannot store the map, the panel reports the map failure separately.

#### Compare saved observations

**Last full snapshot** is the default. A fresh full ranking compares with the most recent preceding complete ranking for that world and **Villages** setting. While the panel stays open, this can be a newer unsaved reading. The comparison identifies it as unsaved. On reopening, only saved history is available. After a Quick Refresh, updated statistics compare with the latest full snapshot. Quick Refresh leaves the record comparison in place.

Choose **Last 24 hours**, **Last 7 days** or **Last 30 days** for a time-based comparison. The panel counts back from the latest record and statistics readings separately. It picks the closest eligible reading at or before each target, up to 24 hours earlier. A statistics comparison needs at least one player with the same score category available in both readings. Zero counts. For example, if the nearest reading only has points and the latest one only has ODA, the panel looks farther back within that window.

Open **Details** to see how many listed players have a value for **Points**, **ODA**, **ODD**, **ODS** and **OD total**. Zero counts as an observed score. The comparison table shows the dates actually used. For time-based comparisons, it skips missing or damaged readings and checks the next eligible one within the same window. A full snapshot can support a record comparison without providing comparable statistics. **Unavailable** means the browser has no suitable earlier reading. Opening the details and changing the period make no game requests.

The browser normally keeps the two most recent full snapshots and up to 31 days of compact history. It tracks coverage of each public score separately. For example, a newer reading with only points no longer displaces a rare OD reading simply because both fall in the same time slot. Each world and **Villages** setting holds up to 256 readings.

**Settings** shows the displayed village-count mode, how many readings it holds, the oldest saved date and an estimate of local ranking storage. The estimate includes stored tribe rosters and their historical positions. It excludes the separate current map cache, personal scores and browser overhead. **Clear older history** asks you to confirm permanent deletion of earlier comparison data for this world and mode. It keeps the latest saved full ranking and its latest Quick scores, the other mode, map, Today and the hourly countdown.

If a new full ranking could not be saved, you can still inspect the saved history and clear older comparisons. The unsaved ranking stays in the open panel. Clearing history does not save it or repeat the collection. Supported tabs receive the cleanup notice even if you close the initiating panel while deletion finishes. A later full ranking can still compare with the saved ranking it replaced. If the panel cannot reread that comparison after a cleanup, returning to the tab retries the local lookup.

Signed changes appear beneath comparable values. Rank arrows indicate an improvement (**↑**) or decline (**↓**), and **=** means the rank is unchanged. **New** means the player or tribe was absent from the comparison ranking. Tribe changes can reflect membership and listed contributors. A change in personal bests measures the difference between records and cannot tell you how many resources were earned during the interval.

Preferences such as page size, view, tribe selection and village counts are local to each world. Search text and the current page are temporary. Profile links use the village ID reported by the game, even when the page address still names the previous village. If that ID is unavailable, the links use the page address. The script does not store credentials or session URLs.

### Early previews on a first load

Without a saved snapshot, the script shows an **incomplete preview** after loading the first page of each selected source category, while the remaining pages continue loading. Preview updates are throttled to avoid unnecessary rendering work. You can change views or browse already loaded entries.

While the preview is loading, rank cells show a dash, leader percentages stay hidden and missing components remain pending. A lower-bound marker identifies incomplete totals. The provisional player ranks described above apply only after the partial collection ends. Tribe sums and loaded-player counts are provisional too. An in-progress preview stays in the panel. Cancelling leaves it visibly incomplete. If a change in positions invalidates every preview row, the panel clears the table and explains why.

A new Full Refresh preserves the last complete ranking. Cancel or Close stops unfinished work. If the browser has already saved the ranking or Quick statistics, that result stands. The panel reports what was saved and skips any remaining map work. A completed map save also stands.

### Your resources today

The Today header shows the source and age of a complete reading. Open its **Details** for server times. **+ page** means that a newer score on the game page changed the display. **Not saved** means this browser could not store the latest complete reading.

**Today’s resources** shows your personal daily total, plundered resources, villages plundered and scavenged resources. The total adds plundered and scavenged resources. Village counts stay separate.

When you reopen the panel, it can restore your latest complete Today row from this browser. Both editions use the same local entry for the same game origin, world and player. The game’s current server date must match the saved day. If that date is unavailable or has changed, the saved row is skipped. **While sitting another account, or if the current player ID is unavailable, the script neither saves nor restores personal readings.**

While a player graph is open, a newer score on the game page still updates Today and the midnight estimate. The chart controls leave the game category unchanged. This works only when the page itself supplies a new value.

The score already on the game page leaves a restored row unchanged. A category selection alone cannot relabel a score. When a new number confirms a category change, it replaces the previous standalone value. Values read one at a time from the page cannot form a complete Today row. The panel tracks which account the page belongs to even when a placeholder appears before the first score. A late value cannot carry over to another player or sitter on reopening.

If another tab saves a complete reading while your panel shows only one category, the panel can use that saved row after a failed or cancelled refresh. It keeps any newer same-day score changes observed since you opened the panel. The updates affect the display and projection only. The saved row and personal history keep the complete reading.

If a personal refresh fails or you cancel, the panel can bring back the last valid display for the same server day, even if the browser could not save it. Open **Details** in Today for the original server time. If a score on the game page changed before or during the refresh, the panel keeps it on screen when it is newer than the saved value for that category. When the page and a complete reading disagree at the same server second, the complete reading takes precedence.

Only complete personal reads enter storage. If another tab saves a conflicting value for the same server second during a refresh, the panel keeps that saved reading when it detects the change. Simultaneous browser writes can still race.

If the panel detects a change of player, world or account-sitting status, it clears Today, player and tribe highlights and the **(you)** continent labels. Profile links and jumps to your own player or tribe are disabled. Reload the page to use those features again. Reopening the panel cannot reassign the previous account’s score.

If a refresh spans server midnight, the panel discards the mixed-day reading. When the returned dates show the open game page is behind, the panel hides yesterday’s scores and midnight estimate until the page catches up. Once the page shows the new date, use **Refresh today**. An older response leaves a valid newer saved reading intact. The panel checks the server date and each category’s time without extra requests.

The script skips known personal-best notices in English, French, Dutch and Japanese. Other wording or languages may need an additional check. If a record appears in place of today’s score, report the label without personal values or account details.

Use **Refresh today** for a fresh reading of all three categories without reloading the world rankings. A full ranking load reuses its first category pages when possible. With village counts disabled, one extra personal village page may be needed. Quick Refresh and map-only refreshes do not fetch Today values. Manual personal refreshes and world collection use the same 300 ms minimum interval and run as separate jobs. Cancel and Close stop pending work.

Each today value shows its percentage of **your own best-ever record** from the displayed complete world snapshot, including the combined resource total and villages plundered. These are personal comparisons; the main ranking still compares world leaders. Percentages can exceed 100% when today beats a listed record. Missing or zero denominators show `(—)`; village comparisons also need historical village records loaded. Click **Details** in the Today header for the record values, snapshot time and explanations. This does not depend on hover help or fetch extra pages.

The three personal reads overlap while their starts remain at least 300 ms apart, with at most three active response bodies. A failed read shows a reason beside the saved row or **Unavailable**. Historical ranking rows cannot supply today’s score.

The row stays tied to the current player even in Tribes or with filters applied. The personal cache uses `localStorage` and keeps only the latest successful complete reading for each eligible player on that world. A partial or failed read cannot replace it. The personal entry excludes names, URLs, credentials and sitter details. The script keeps these scores out of public rankings, public history and cross-tab messages. If local storage is unavailable or cleared, use **Refresh today** to collect the row again.

### Midnight estimate and daily history

**Est. by midnight** shows the projected total, plundered amount and scavenged amount directly under your resources when both amounts have a usable reading from 01:00 server time onward. The panel divides each resource by the fraction of the server day elapsed at its reading, rounds it and adds both estimates. At 12:00, for example, 150,000 plundered and 50,000 scavenged project to 400,000 total. Breaks and batch arrivals can change the pace considerably. Reopening cached values keeps their original times.

Open **Daily history** to compare a complete reading with yesterday and the prior seven server days. Each day supplies its latest saved reading at or up to 60 minutes before today's reading time. The average shows the number of matching days. The percentage compares today with that average. A missing reading or zero average leaves the percentage blank as a dash. **To beat record** shows what remains to exceed each available personal record. There is no single combined record date.

Expand **Last reading per day** for observed totals and the best observed totals over the previous 7 and 30 days. A day's final saved reading can be hours before midnight. The log grows from successful complete reads in this version. Cached restores and individual page updates add nothing. Use **Refresh today** at a similar time each day for comparable data.

A separate IndexedDB database keeps the latest complete reading per server hour for today and the preceding 30 calendar days, up to 744 readings per player and world in this browser. Retention is applied on access. Both editions share the same history and skip it during account sitting or without a player ID. **Clear personal history** asks for confirmation and removes just this log. Your latest Today row, public rankings and hourly allowance stay intact.

### Favorites

Click the star at the far left of the row, before the rank number, to add or remove that player. Choose **Rankings → Favorites** or click the star count to switch between the full list and your favorites. Favorites has its own search, column filters and sort order. Tribe, points, continent and distance filters still apply. The normal rank and leader percentages refer to the full world ranking. In distance mode the rank shows the nearest matching favorites first.

Both editions share the list on this browser for the same game origin, world and viewing player. The list stores only the starred player IDs in `localStorage`. A renamed player keeps their star. A favorite missing from the current roster stays saved and reappears if listed again. Open tabs follow saved changes. Simultaneous edits can race. With unavailable storage, a missing player ID or account sitting, stars apply only in the open panel.

### Biggest gains

Set **Period** above the rankings. In **Players** or **Favorites**, pick a **Biggest gains** metric. For example, choose **Last 24 hours**, enable **Within**, then choose **ODA** to see who gained the most ODA nearby. The selected change determines the order. The panel highlights gains and losses and leaves unchanged rows blank underneath. Positive changes come first, then zeroes and losses. New players and missing comparisons stay at the end. Rank keeps its original meaning. Sorting Tribes preserves your Biggest gains choice. In Players or Favorites, choose **Off** to return to the previous order or click a player heading to sort by current values.

Points and OD changes use statistics readings. Resource and villages plundered changes use complete rankings. A higher personal record shows an improvement to a best-ever score. It cannot tell you the resources collected during the period. If no comparable scores exist, select another period or wait for another snapshot.

### Compare players

1. Choose **Compare players** and check two to five players in the **Rank** column. Use **Add me** to include your own listed player. Selections stay with you across searches, pages and Favorites.
2. Select **Show graph**. Choose a metric and **24 hours**, **7 days** or **30 days**. When the individual and comparison graphs are both open, changing either graph updates both immediately. Adding or removing players keeps the displayed metric and range. The graph range is independent of the **Period** selector above the rankings.
3. Hover, tap or use the arrow keys to inspect an observation. The small number under **Selected** shows the change since the preceding point. **To latest** shows how much changed from the selected point to the latest reading. Click a name in the legend to highlight its line. One timestamp shows individual markers. Missing values leave gaps.

Use **Hide graph** to keep the selection, the **×** beside a name to remove one player, or **Exit comparison** to clear the selection. The chart and gains use local data. They make no extra requests and do not spend the hourly allowance.

### Individual player history

In a complete **Players** ranking, click the graph icon immediately before a name. The first graph opens on **Points** over **24 hours**. The expanded row shows current values and changes over 24 hours, 7 days and 30 days. Hover over a value or select a period heading to see the actual comparison times. Rank always means the world ranking by combined records, including when you sort by distance. Villages means the **villages plundered** record.

The first available reading appears as a single **Starting point** with its value and timestamp. The trend starts at the first measured value in the selected range. A missing value leaves a gap. A reported zero remains a real score. If earlier readings fall outside the selected period, try **7 days** or **30 days**.

Choose a metric and time range above the graph. The panel remembers both while you compare players, close a graph, change pages or switch views. For example, choose **ODA** and **7 days**, then open another player to see their ODA for the same range. Closing the panel resets both choices. If a snapshot omits village counts, a selected **Villages plundered** graph temporarily shows Points.

Hover, tap or use the arrow keys to inspect readings. The number beside the selected value shows the change from the previous point on the same line. A plus or minus indicates a gain or loss. World rank uses ↑ for an improvement and ↓ for a drop. Zero means no change. Both charts leave this number blank at the start of the period and after a gap. Full snapshots supply the records and rank. Quick Refresh can add points and OD readings. The graph uses timestamps from saved snapshots for this world and village-count setting, plus the displayed value. Missing observations can leave gaps. An empty comparison needs more history. Opening either history panel makes no game requests.

### Player and tribe views

**Points** comes from the public `/map/player.txt` export. The four final columns show **ODA** (opponents defeated attacking), **ODD** (defending), **ODS** (supporting) and **OD total**. Full and quick refreshes read `kill_att.txt`, `kill_def.txt`, `kill_sup.txt` and `kill_all.txt` once each and join by player ID. The total comes directly from the published total ranking because the files can update at different times.

When both readings contain the score, increases and decreases appear beneath it. Unchanged scores have no second line. Screen readers can still identify a zero change. A reported zero displays as **0**. A dash means unavailable. Missing entries and older snapshots without OD scores cannot establish a change. Use [the comparison period](#compare-saved-observations) to see which observations are being compared.

Use **Players** for the existing personal-record leaderboard or **Tribes** to sum the loaded records of players listed under each tribe. Tribe totals combine members' personal daily records, which may come from different dates; they are not a tribe record achieved on one shared day. **Players listed** counts the players included in these sums, not the entire roster. Players without a tribe are excluded from the tribe view and their excluded count is shown.

Percentages compare the leader in the selected view. Switching views keeps your selected page size and returns to page 1, without loading the game pages again. Individual record dates remain available in the player view; the tribe view has no misleading shared record date.

Underlined record values open details on hover, keyboard focus or tap.

Use **Find me** to jump to your highlighted player row, or **Find my tribe** in the tribe view. The button respects your selected page size and is disabled with an explanation if your player or tribe is not listed. If you change tribes on the same page, the highlight and jump follow your membership. Leaving a tribe disables the tribe jump. The ranking itself still reflects its last full collection.

### Tribe performance

Choose **Tribes → Performance** to rank tribes by total points. **Records** keeps the original resource ranking. Performance includes all affiliated players found in the public player export, even those with no listed resource record. Tags and player names come from the saved rankings. Unknown names appear as linked IDs.

Use **Period** to select the previous full snapshot, 24 hours, 7 days or 30 days. The date shown is the actual baseline. A Quick Refresh compares with the most recent full snapshot by default. Opening either table reads local data only.

| Column | Meaning |
| --- | --- |
| Members | Current members. Green counts arrivals and red counts departures. Expand a tribe with the arrow beside its tag to see the players. |
| Villages | Owned villages. When both maps agree with their player counts, the small numbers show newly owned and lost locations. Internal transfers cancel. Otherwise a single change shows the net count when available. Membership changes can move villages between tribes without a conquest. |
| Points | Current total with the overall change, including membership changes. |
| Points Δ (stayed) | Points gained or lost by members of that tribe at both readings. |
| Avg growth | Points change per continuing member with both scores. |
| ODA, ODD, ODS and OD total | The published scores summed independently. A ≥ value and fraction indicate partial coverage. Incomplete totals sort last and do not produce a total change. |

Expand a row to compare each metric, including the contribution from continuing members and how many scores could be paired. For example, if a recruit brings 8,000 points and the other members gain 500, the overall change is +8,500 and **Points Δ (stayed)** is +500.

**Upgrading from an older version.** Older readings may show only listed contributors. Their membership changes describe listings only. Legacy Quick readings cannot confirm a membership change. A comparison of full public rosters needs two compatible observations saved with this version or later. Map-only refreshes do not add a tribe observation. Changes include only what can be seen at the two endpoints.

### Panel layout and columns

Red bars mark the title, **Today’s resources**, **Rankings** and the ranking table headers. The **Period** row and score cells stay on light parchment. A gold arrow shows the sort direction. An active filter has a dark funnel on gold. Your row has a gold background and a red edge. Grey buttons are unavailable.

Ranking names stay on one line. If a ranking needs more room, Tribal Chronicle uses the free space beside the game column. The panel keeps that width as you browse and adapts when you resize or zoom. On narrow screens the name gets extra space in the stacked layout. An exceptionally long name may end in an ellipsis. The player link and history button still identify the same player.

Quick Refresh and Full Refresh share a countdown in the header. One **Updated** time covers a full ranking, its statistics and its map when collected together. Separate ages appear when sources differ or a reading is missing. Open **Details** beside **Map** for the exact times. Click **Today’s resources** to collapse the breakdown, estimate and history. The total stays visible when available, and **Refresh today** still works.

Use **Rankings** to choose a list and narrow it with filters. The next row groups the comparison period, player tools and **Columns**. Search and paging sit directly above the results.

Open **Columns** to hide or restore scores. Rank and the player or tribe name always stay visible. **Show all** restores every column for the current table. Hiding a column clears its sort, filter and Biggest gains selection. Selecting a hidden score under **Biggest gains** temporarily shows it while you use it for gains, sorting or filtering.

This browser remembers the Today layout and the columns for each world and edition. Players, Favorites, tribe Records and tribe Performance each have their own column choices. These controls use local data and leave the hourly allowance untouched.

### Sort and filter the rankings

Click a ranking heading to sort all matching rows across pages. Click it again to reverse the order. Scores start highest first, names start alphabetically and distance starts nearest first. Missing values stay last. Sorting preserves each player's or tribe's rank. Select **Rank** after another heading to restore rank order. Moving between pages reuses the sorted results and the existing table without making game requests.

Select the funnel beside a heading to filter it. Enter part of a name or tribe tag, or set a minimum, maximum or both for a number. The range includes both endpoints. For example, set the **Points** minimum to 10000 and select **ODA** to see the highest attacking scores among those players.

Column filters combine with search, membership, continent and distance. Each view remembers its own sort and filters while the panel stays open. Use **Clear filter** in a funnel menu to remove that filter. **Clear** beside Search removes the search and column filters for the current view.

### Search and show your tribe

Use **Search** beside the self/tribe jump, or press Enter. In the individual view it matches player names or tribe tags; in Per tribe it matches tribe tags. Matching is case-insensitive. Each view retains its own search while the panel stays open.

In Individual players, select a tribe from the dropdown beside **Members only**. Your own tribe is selected by default and appears first among the tribes. Other tribes follow their combined-total ranking, with labels such as **1. Tribe name** using the same global ranks as Per tribe view. Incomplete previews omit rank numbers until loading finishes. The checkbox starts off and turns the selected-tribe filter on or off. You can choose another listed tribe even if you have no tribe yourself. The filter combines with Search. These controls sit to the right of View and hide in Per tribe view, preserving their selection when you switch back. Tribe membership is taken from the last full ranking. Use Full Refresh to update it.

### Filter players by size

In **Players** or **Favorites**, check **≥ 1/20 of my points** beside **Within**. The checkbox then shows the minimum score. If you have 20,000 points, the list includes players with 1,000 or more. Players with unknown points are hidden while checked.

The panel takes your points from the game page or, if needed, your row in the complete ranking. The filter needs a complete ranking and a known score for you. Viewing partial results pauses the filter and preserves your choice. **View complete ranking** restores it when those conditions are met, including when you use **Within**. The checkbox starts off each time you open the panel and sends no requests.

Use it with **Within** to rank nearby players who meet the points threshold. Tribe totals stay unchanged. Public points can lag, and the filter cannot establish whether the game permits an attack.

### Filter players by distance and continent

In **Players**, check **Within** and enter a radius in fields. The checkbox starts off, and the radius defaults to 10. The active village coordinates appear beside the radius. The script measures straight-line distance to each listed player's nearest owned village, including your own at distance zero when listed. It includes the boundary and rounds only the displayed distance. Search, tribe and continent filters still apply. You can leave **All continents** selected or choose a continent independently. A player must match both filters when both are active. Their nearest village can be across the continent boundary.

The **Distance** column follows the player's name. The panel ranks the matching players nearest first. Search and column filters that find the same players give them the same distance ranks. The **Rank** filter then selects positions without renumbering them. Equal distances share a rank, so two players tied for first are followed by rank 3. Resource percentages and score changes still refer to the world snapshots. Rank changes are hidden in this mode. Uncheck **Within** to restore the global resource ranks and keep the selected continent. The panel retains the radius until you close it.

While **Within** is active, the panel checks the current village locally. Switching villages on the same page recalculates distances from the new coordinates using the saved map, including when a map refresh fails during the switch. If the coordinates disappear, the filter turns off. A player without a known village location is omitted from distance results. With distance filtering off, changing villages keeps the current page and the next navigation click works immediately.

The radius applies 175 ms after you stop typing, or immediately on Enter or leaving the field. You can click a heading or navigation control directly after editing. If an older map has no positions, use a full or quick refresh or **Map → Refresh continents** when available.

**Continent** starts at **All continents** each launch. The K00–K99 options cover populated continents including barbarian villages. A player matches if the world village export lists at least one village they own there. Full player records, percentages and score changes remain unchanged. Global ranks appear when **Within** is off. The control hides in Tribes and does not change tribe totals.

Continents where you own villages are labelled **K54 (you)** and receive bold styling. All your listed continents are marked, using the same cached village membership. [Native option styling varies by browser/operating system](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option#legacy_option_styling), so the text label remains useful even where bold is not displayed. No additional requests are needed.

Use **Load continents** to add the filter to an existing cached ranking. The action then becomes **Refresh continents**. Full and quick refreshes also collect the village map. During a full load, the main status line in Players and Tribes shows **Ranking saved. Updating the map…** while the script downloads and saves the map. Closing at this point cancels unfinished map work. The ranking stays saved, but distance filtering uses the previous map or stays unavailable until the next permitted refresh. The map is cached separately per world and its download time is shown. Opening the panel restores local data without fetching the village file. A failed map refresh keeps the ranking and any prior valid map available with a notice.

Once membership is available, **Map** holds its timestamp, refresh action and explanation. If your selected continent disappears from the new map, the filter returns to **All continents**. The panel reports the filter change separately from the map save result. Loading failures, cancellation and unsaved-data notices stay visible without opening that disclosure.

If a map download fails or you cancel it, you can retry with **Load continents** or **Refresh continents** once the hourly wait ends. A successful map save clears the old map warning in the open panel. The ranking details and any missing-statistics notices stay visible. A newer map saved in another tab also clears the warning when this panel loads it.

Continent presence describes the public village export at download time, which can lag changes in the game. It does not identify where historical resources were earned. Players spanning continents can appear in several filters; their records are never split or added twice within one selection.

Search and filtering use the loaded/cached data only. They do not fetch ranking pages or save a filtered cache. World ranks and leader percentages remain the original global values; filtering does not promote the first match to rank 1 or 100%. Page size is preserved, while applying a search/filter returns to page 1. If your own row is hidden by a filter, the self jump explains why it is disabled.

Tribe options are reused during local navigation and filtering. New preview, completed or refreshed data updates their names and ranks.

### Leader comparisons

**Combined** keeps its percentage beside the total. Hover over, focus or tap **Plundered** or **Scavenged** values to see their percentages and record dates. A tribe can have mixed record dates.

Each percentage uses the highest value in its column across the full player or tribe ranking. Ties for first show **100%**. A value of 750,000 against a leader with 1,000,000 shows **75%**. An all-zero column has no leader percentage. A missing date leaves the percentage available.

### Plundered village records

**Villages plundered** shows the separate best-day count and any gain or loss since the selected comparison. Hover over, focus or tap the count for a player’s record date. Counts do not contribute to resource totals or rank. Players listed only for village counts are excluded from the resource ranking.

### Loading time and controls

Elapsed time is shown during loading and the total duration is shown on completion. Timing includes network requests, checks and parsing. Loading actions and the view selector share a spaced, wrapping toolbar. Pagination appears above the table: under the selector for individual players, and below the explanatory/exclusion text for tribes.

**Settings** shows the fixed limits. Upgrading ignores saved speed choices and keeps your other display preferences. Completion shows the elapsed time and the limits used.

The panel waits at least **300 ms** between game requests, measured at the actual start after local storage checks. **Three** requests can be in progress at once, including responses still downloading. All selected categories share those limits. For example, 402 requests need at least 120.3 seconds between the first and last starts. Network delays, parsing and retries can add time.

Opening a cached snapshot does not measure fresh collection time. A Quick Refresh reads a different set of data from a Full Refresh. Compare the same action, world and village-count setting if you have permission to measure performance. Wait for the next hourly allowance between world collections. Network conditions and changing source page counts can affect results. Earlier synthetic comparisons are documented in [performance-investigation.md](docs/performance-investigation.md).

### Village counts and parallel loading

**Villages** is enabled by default. Turn it off before a full collection to load only the two resource rankings. Village cells then say **Not loaded**. This option skips the village-count ranking. The separate public village map is still used for distance and continent filtering.

The panel follows each category’s Next links in order, one page at a time. When the next page is ready to request, the panel favours reading two neighbouring pages close together. Other categories can use the available slots while a response is pending. The status shows pages read so far and the final total for each finished category.

A player can still move during a refresh. If a page ends with the same player who starts the next page, the panel can reread the earlier page. A newcomer or a promotion can explain the overlap. This check also works on a short final page when its Next link leads to an empty page with no further link. The panel checks that each player now appears once, the ranks and scores line up and the Next link still matches. If the change cannot be verified, the panel keeps the last complete records. It cancels pending requests before any eligible Quick fallback and waits out any remaining HTTP 429 retry delay.

Switching **Villages** checks local storage without making requests. Quick Refresh requires a saved ranking for the selected setting. Switch back to the setting shown beside the ranking or use Full Refresh to collect the selected one.

### Loading progress

The extra check of a ranking page has one attempt. Other ranking and Today reads can retry temporary network errors, timeouts and HTTP 429/502/503/504 responses twice, after one and two seconds. Each attempt has 20 seconds, including cleanup of rejected responses. If cleanup stalls until the deadline, the panel reports the original error and stops the load. Cancel interrupts cleanup and retry waits. The same fixed request limits apply to retries. A server **Retry-After** delay over 60 seconds stops recovery.

A login or verification page, HTTP 401 or 403, or a redirect stops collection. This includes **Refresh today**, the extra personal village page when **Villages** is off, and public exports. The script never follows or retries a redirected game request. Check the game before retrying. An hourly refresh that already started still counts.

Unexpected ranking response origins and malformed rankings stop the load. The last complete ranking stays available. If a public export loses its connection or times out, the panel can retry that file once during the same collection. It skips retries for HTTP errors and invalid data. A public export that returns HTTP 429 or a **Retry-After** header stops further downloads for that collection. Even an empty **Content-Range** header invalidates an export.

The panel follows the game’s ranking links and ignores unrelated page actions and quickbar links. If a category previously had positive records and now opens empty, the panel checks the first page once more. A second empty result stops the ranking and leaves the saved data intact.

Without previous positive records, a blank first page with a **Next** link can use one of the shared checks. If both reads are blank and keep the same link, the linked page must also be empty. Finding players there blocks saving. A blank opening page without a link needs no extra read in this case.

If the ranking ends sooner than before on a short or empty page after the first page, the panel can reread that offset once. A short final page can also show a definite gap in the numbered ranks, even on a first load or when the ranking has grown.

A newcomer can hide a missing last player by keeping the count unchanged. Even with consecutive ranks, the panel can recheck the final page after repairing an earlier page if the missing player’s previous score fits at the bottom. If no check remains for a suspected gap, the last complete ranking stays intact.

If the missing player was alone on the final page, that page can appear empty. When a full page links to it, the panel can reread the empty page if the missing player’s previous positive score was at or below the last score on the full page. This check follows the game’s link and never guesses a page number.

All these checks draw from the same two or three extra reads. The panel never fills missing scores from an earlier snapshot. Players can still leave the rankings, and some omissions may go undetected.

An early end can also trigger a check of the next page, even when the apparent last page is the first page or contains fewer players than usual. The panel also checks the next page if an apparent end still links ahead. Finding another player beyond the apparent end stops the ranking. When a shorter ranking ends on the first page with no Next link, the check must return an empty page. Previous counts never supply scores.

The panel checks for an offline browser or a visible login or verification prompt again while the browser can still cancel the hourly start. Stopping at this point leaves the hour available. A prompt appearing during collection or HTML returned in place of a public export stops further downloads. An hourly start already recorded still counts. This also applies if the browser goes offline as the Quick fallback begins.

### Privacy and maintenance

Ranking loading reads pages from the current game origin only. The optional automatic quickbar route and explicit **Update** button additionally check GitHub's public release ref and load code from jsDelivr; lookup and immutable requests omit credentials and referrers. Only the fixed public repository/ref and cache nonce are used, with no game/account context. Fixed-version launches remain pinned until you explicitly press Update. There is no telemetry or external stat service. Player names are rendered as text. Raw saved game pages, which may contain account/session data, must never be committed. Test fixtures use synthetic public-style records.

### Development

Use Node.js 22 or newer:

```sh
npm ci
npm run build
npm run check
```

Edit the shared modules and edition entries under `src/`, then regenerate both readable standalone scripts with `npm run build`. Do not edit the generated files in `scripts/` directly. `npm run check` rejects stale outputs and checks their JavaScript syntax. No bundler or runtime dependency is needed. See [development structure](docs/development.md) for the module boundaries and edition settings.

Run the relevant `node --test tests/<name>.test.cjs` checks for the change; CI runs `npm test` for both editions. Tests cover the ranking parser, joining and sorting, pagination, portability and loading failures using offline data. They do not establish Script Library approval or live compatibility.

The Library-only commands `npm run build:library` and `npm run check:library` remain available. Commit generated files alongside their source; see [candidate preparation](docs/approval-workflow.md#prepare-a-candidate) for freezing the version and hash. A routine source update keeps the recommended quickbar snippet unchanged.

### Script Library submission

The [official Script Library FAQ](https://support.innogames.com/kb/TribalWars/en_DK/6023) directs creators to submit new scripts through **Beta zz1 in-game**. Read the full submission guidelines there. The team reviews security, rule compliance and performance; availability in each market is at its Community Manager’s discretion. Settings must be available through an in-game interface rather than edits to source code.

Submit the readable script and describe its metric, same-origin ranking requests, pagination delay, cancellation and error handling. Approval and live testing are separate steps; this repository does not claim either.

Submit the exact Library artifact from a frozen acceptance commit, with its SHA-256 and [candidate notes](docs/script-library-review.md). The public sources checked do not give an approved numerical request rate or concurrency limit. Ask reviewers to accept or revise the proposed profile and multi-page batching. The full Beta zz1 guidelines and authorized runtime checks remain required review gates; they have not been treated as complete merely because development tests pass.
## Loading controls

The header groups the main actions on the right. **Details**, **Settings** and **Map** expand from the status line. Settings shows the fixed request limits and lets you manage village counts and local comparison history. Cancel appears only during a job.

The Players and Favorites views group the view, tribe, continent and distance controls above Biggest gains, Compare players, search and navigation. In **Tribes**, contributor counts occupy the same space. Open **Details** for details of tribe totals and membership changes. Type a page number between **Prev** and **Next** and press **Go** or Enter. The table checks the available space again when you change pages or resize the window. It first wraps percentages and tightens column spacing. If the columns still cannot fit, each player or tribe gets a grid of labelled values. Open **Sort & filter** to reach the same headings and funnels in this layout.

Both editions enforce the same hourly world collection limit described under [Saved world rankings and Refresh](#saved-world-rankings-and-refresh). This reflects the Script Library Rules observed on Beta zz1 on 3 December 2026. Passing offline checks does not grant game approval.

Each ranking attempt has a 20-second timeout. A run stops at 10,000 pages per category, or sooner at the end of each ranking. A full collection also permits two verification reads, or three with **Villages** enabled. Each category and offset combination can be rechecked once. The adjacent boundary check counts toward the page limit. Cancellation, category mismatches, malformed records, unresolved gaps, duplicate players and request failures prevent an incomplete ranking from replacing the last complete one. The table defaults to 25 players per output page, with 50, 100 and 250 also available. Page changes use the loaded results and do not request rankings again. These limits are implementation choices pending team review.
