# Simple Geb’s Tribal Wars scripts

Readable quality-of-life scripts by Simple Geb. First script: **Combined daily records**.

Project home: [blagagrobert-cell/SimpleGeb-s-TW-scripts](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts).

## Release channels

- **[acceptance](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/acceptance):** Library candidates being prepared or reviewed; not approved.
- **[live](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/live):** only exact versions with recorded game-team approval. No scripts are approved yet, so this channel starts empty of scripts.
- **Development:** the existing task branch, quickbar and `release/combined-records` pointer remain an unapproved development/testing channel. Passing CI does not mean game approval.

The [approval workflow](docs/approval-workflow.md) explains candidate freezing, evidence and manual promotion. A candidate is never promoted to `live` automatically.

The [v0.10.13 submission packet](docs/submissions/combined-daily-records-v0.10.13/README.md) identifies the exact Library file on this branch, its checksum and offline validation. Build the ZIP with `python3 tools/prepare-submission.py`. The acceptance launcher still follows the separate `acceptance` branch. Live testing, licence acceptance and submission remain pending.

## Combined daily records

For each player, adds their best-ever single-day **resources scavenged** record to their best-ever single-day **resources plundered** record, then ranks players by the total, descending. These records may have been achieved on different dates. This does **not** show resources earned together on one day.

Example: scavenged record 1,200,000 + plundered record 800,000 = combined record 2,000,000.

The script is designed for worlds using the standard Tribal Wars in-a-day ranking layout. It uses the world and game context where it runs; there are no fixed world, village or player IDs. A world without scavenging, or an unrecognized page layout, should produce an explanatory error. Compatibility with every world, language and future game version has not been live-verified.

### Status and use

**Development candidate — not approved for live game use or listed in the Script Library.** Follow your market’s current rules; do not assume public source code grants permission to run it. Development checks use offline sanitized fixtures.

The development deliverable is `scripts/combined-records.js`; the separate readable Library candidate is `scripts/library/combined-records.js` on `acceptance`. It removes external bootstrap/update requests, isolates Library preferences, requests Today only by explicit action and offers the same trial request settings as development: **50 ms / 32 requests by default**, with intervals **300/100/50/25 ms** and caps **64/32/18/6/3**. **These settings are proposed for review, not approved limits.** Development keeps its latest-version launcher.

For an authorized development or review environment, run the chosen artifact on an **In a day** ranking screen, then start loading. Full resource lists are needed for accurate placement, plus the optional village ranking for its detail. Cancel stops loading. The development edition reads three Today pages when opened on a native ranking page; the Library edition does not. Neither polls or performs gameplay actions.

The combined total is a loading-time snapshot, since records can change while pages are loaded. A player absent from a category is assigned zero only after that category has finished loading. Equal totals share a competition rank (1, 1, 3). The table retains each source record’s date.

Your own row and other members of your current tribe use the native game highlighting when current-player information is available.

### Acceptance quickbar — latest candidate

Name a separate quickbar entry **Combined records — Acceptance**, paste this entire line into its URL/script field and save it once. Open **Rankings → In a day** before clicking it.

<!-- acceptance-launcher:start -->
```javascript
javascript:(async function(){if(document.getElementById('sg-combined-records')){alert('Close the existing panel before loading latest acceptance.');return;}if(window.__sgAcceptanceLoading)return;window.__sgAcceptanceLoading=true;var c=new AbortController(),t=setTimeout(function(){c.abort();},20000),s;try{var r=await fetch('https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/acceptance?launch='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:c.signal});if(!r.ok)throw Error('GitHub HTTP '+r.status);var d=await r.json();if(d.ref!=='refs/heads/acceptance'||d.object?.type!=='commit'||typeof d.object.sha!=='string'||!/^[0-9a-f]{40}$/.test(d.object.sha))throw Error('Invalid acceptance reference');clearTimeout(t);if(document.getElementById('sg-combined-records'))throw Error('Close the existing panel first');await new Promise(function(resolve,reject){s=document.createElement('script');s.referrerPolicy='no-referrer';s.crossOrigin='anonymous';s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+d.object.sha+'/scripts/library/combined-records.js';s.onload=resolve;s.onerror=function(){reject(Error('CDN script could not load'));};document.head.appendChild(s);});}catch(e){alert('Acceptance loader: '+(c.signal.aborted?'GitHub request timed out':e.message));}finally{clearTimeout(t);if(s)s.remove();window.__sgAcceptanceLoading=false;}})();void(0);
```
<!-- acceptance-launcher:end -->

Each launch resolves the current `acceptance` commit through the public GitHub API and loads that exact commit's `scripts/library/combined-records.js` from jsDelivr. It avoids branch-CDN cache delays and never falls back to an older bundled version. Close the existing panel or reload before launching to adopt an update; an active panel is never replaced. Repeated clicks while loading share the current attempt. API/network/rate-limit or CDN failures show an alert; the game must permit these external hosts.

This external launcher is only for acceptance testing. The standalone Library submission file remains free of external loading/updating code. For a reproducible test of v0.10.13, use the pinned file in the review ZIP. The acceptance launcher follows only the version published to that channel.

### Quickbar installation and use

Use this launcher only in an environment where the Tribal Wars team permits development testing. It does not grant Script Library approval.

1. Open your world's quickbar editor and add a new script/link entry.
2. Name it **Combined records**.
3. Paste the entire single line below into the entry's URL/script field, including `javascript:`, and save it.

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@ff342bffdeadfd80cdc9e9c68d77b7da5ae69382/scripts/combined-records.js?sg_latest=1';s.onload=function(){s.remove();};s.onerror=function(){s.remove();alert('Script could not load. The game may block this external host; do not disable browser security controls.');};document.head.appendChild(s);}());
```

4. Close any existing script panel, then click **Combined records** on the world you want to inspect. If you are elsewhere, it redirects to **Rankings → In a day**, preserving your village and sitter context. After that full page reload, click **Combined records** again to open the panel. If already on In a day, the panel opens immediately without changing the category or page.
5. With no saved snapshot, click **Load rankings** once; otherwise the cached table appears automatically and **Refresh** fetches fresh values.
6. Wait for **Complete**. The table shows players in descending combined-total order, with each record's original date. Use **Previous** and **Next** to browse the results, or enter a page number and click **Go**. The **Per page** selector offers 25 (default), 50, 100, or 250; changing it returns to page 1.

**Cancel** stops loading; **Close** removes the panel. Reloading the game also removes it, while the quickbar entry remains available for another run. Loading must finish for all selected source rankings before a complete ranking is saved. A first-load preview is explicitly incomplete.

This is the recommended **latest-version launcher**. Its loader file is immutable, while `sg_latest=1` makes it resolve the newest validated release on every launch. It avoids branch-cache delays. Install it once; routine updates do not require changing this saved entry.

To adopt an update, **close the existing panel and launch again**, or reload the game before launching. An open panel keeps running its current code; the launcher does not interrupt an ongoing ranking load to replace it.

The panel title includes its running version, for example **Combined daily records v0.10.13**. This identifies the loaded code independently of the ranking snapshot's last-loaded date; it does not claim that a newer release is unavailable.

Use **Update** beside the version to check the latest validated release. It reports **Already latest** when the version matches, or replaces the idle panel and reports **Updated to v…** after a successful update. Checks and failures appear beside the button. Updates are disabled while rankings or Today values load; loading actions are locked during an update. A failed update keeps the existing panel. This explicit action uses the same public GitHub release ref and immutable CDN host, including when you originally launched a fixed version.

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

If loading fails, check the error message. A CDN/network error or browser content-security restriction may prevent the launcher from running; do not disable browser security controls. An unavailable category or unsupported game layout stops the script without producing a partial ranking. If your account has no quickbar editor, this installation method is unavailable for that account. If collection stops on a pagination error, report the full panel message: it includes the category, collection/discovery phase, offset and row count without account tokens. Browser-extension messaging errors and blocked ad requests may be unrelated to the script.

The player table starts with **Rank**, **Points**, **Player** and **Tribe**, followed by resource records, villages plundered and four opponents defeated scores. Hover over, focus or tap an underlined record to see the date it was achieved. Press Escape to dismiss the date.

The repository must be public for this hosted launcher to work. A private repository returns 404 to anonymous loaders. The game can still block the CDN host or quickbar execution under its [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src); this launcher does not bypass that policy. If blocked, use the game team's approved Script Library/testing route.

### Saved world rankings and Refresh

If a page ends before records already seen farther down the ranking, the load stops and preserves the last complete snapshot. The same applies to malformed pagination offsets, impossible numeric ranks and unfamiliar status rows. Header-only empty tables and recognized English empty-list messages remain supported. An unfamiliar localized message may need a sanitized example before the script can recognize it safely.

Complete rankings retain the previous complete snapshot for the same world and village-count mode. Player and tribe total, plundered and scavenged values show signed resource changes beneath each current value, while ranks show movement (**↑** improvement, **↓** decline, **=** unchanged). **New** means the entry was absent from the previous snapshot; an em dash means no comparable baseline. The comparison caption identifies the previous load time. Previews never show definitive changes, and local filters do not alter global ranks or deltas. Tribe changes include membership and listed-player changes as well as record improvements; this is snapshot-to-snapshot movement, not resources earned today.

Your preferences are remembered separately for each world in this browser: page size, player/tribe view, tribe filter and selected tribe, village counts, request interval and maximum requests. Search text and the current page are not saved. Restoring settings adds no ranking requests and preserves your selected request pace. Invalid or unavailable browser storage falls back to usable defaults.

The first successful full load saves a snapshot in this browser's IndexedDB storage, separated by world. On later launches, the saved table appears automatically without reloading the full ranking. The personal today row uses separate fresh values, as described below. One compact status line shows the player count, **last loaded** time and village-count mode. Open **Record information** for storage and date details. Relative record dates such as “yesterday” refer to that snapshot's load time, not necessarily today.

Use **Refresh** for fresh values. Your complete saved table remains usable while loading, and view/page-size choices are preserved. Fresh data replaces it only after successful full loading. Failed or cancelled refreshes do not overwrite the previous good snapshot. There is no automatic expiration or refresh; the displayed timestamp tells you how old the data is.

This cache is local to the current browser and world, not shared across devices. Clearing site data or browser storage eviction removes it. Storage failure does not hide fresh results, but a notice explains if the snapshot could not be saved. No credentials, village/sitter URLs or game session data are cached; profile links are rebuilt for the current game context.

### Early previews on a first load

Without a saved snapshot, the script shows an **incomplete preview** after loading the first page of each selected source category, while the remaining pages continue loading. Preview updates are throttled to avoid unnecessary rendering work. You can change views or browse already loaded entries.

Preview ranks are not final world ranks: rank cells show an em dash, leader percentages are withheld, missing components display as pending, and incomplete totals use a lower-bound marker. Tribe sums and loaded-player counts are provisional too. Only the complete final result is saved. Cancelling leaves any preview visibly incomplete.

When a good cached snapshot exists, Refresh keeps showing that complete saved view instead of replacing it with a provisional preview. Background loading runs in the current game page; closing the panel or leaving the page stops the unfinished run.

### Your resources today

**Your resources today** fills the available width above the ranking filters. It shows your own total, plundered resources, villages plundered and scavenged resources. In compact layouts each label sits beside its value. **Refresh today** updates this section. The total is the sum of the two resource amounts. Village counts stay separate. Each value comes from the game's personal daily score. The panel checks that all readings belong to one server day and marks missing values as unavailable.

The development edition reads three category pages when opened on a native ranking page, even with cached rankings. The Library edition makes no automatic opening requests. Use **Refresh today** to update just these values without loading the full ranking. A full Load/Refresh reuses its first category-page responses for the personal row. If world village counts are disabled, only one additional village page is read for your personal count, not the full village ranking. Personal-only reads and full loading are serialized and use the selected request interval; there is no automatic polling. Cancel and Close stop pending work.

Each today value shows its percentage of **your own best-ever record** from the displayed complete world snapshot, including the combined resource total and villages plundered. These are personal comparisons; the main ranking still compares world leaders. Percentages can exceed 100% when today beats a listed record. Missing or zero denominators show `(—)`; village comparisons also need historical village records loaded. Click **Comparison info** for the record values, snapshot time and explanations. This does not depend on hover help or fetch extra pages.

The three personal reads overlap while their starts remain at least the selected interval apart, with at most three active response bodies. If a personal read fails, its reason appears directly beside **Unavailable**. Personal-best notices beside the native score are supported without treating the notice or historical rows as today's score.

The row always refers to your current player, including in Per tribe view or when other players are filtered. Its values are not stored in the shared world snapshot. The world's cached timestamp and the personal row's server timestamp describe separate reads.

### Player and tribe views

**Points** shows world points from the public `/map/player.txt` export. The four final columns show **ODA** (opponents defeated attacking), **ODD** (defending), **ODS** (supporting) and **OD total**. The script reads `kill_att.txt`, `kill_def.txt`, `kill_sup.txt` and `kill_all.txt` once each per nonempty ranking load. It joins them by player ID. The total comes directly from the published total ranking because the files can update at different times.

Each score shows the signed change below its value when both complete snapshots contain that score for the same player, world and village-count setting. A reported zero displays as **0**. A dash means no value was available. Missing entries, failed exports and older snapshots without OD scores do not produce invented changes. For a cache that predates OD, use the main **Refresh** to collect the first values. The next complete **Refresh** with the same village-count setting can show the first changes. **Refresh today** only updates your personal daily records. A v0.10.9 snapshot can already supply a points baseline.

The short **Points** label beside the title follows changes to the game's visible points counter when available. It makes no requests. The game controls when that counter updates. The leaderboard stays tied to the saved exports and can lag the page. A normal **Refresh** updates the world records. The script does not poll the server.

Use **Players** for the existing personal-record leaderboard or **Tribes** to sum the loaded records of players listed under each tribe. Tribe totals combine members' personal daily records, which may come from different dates; they are not a tribe record achieved on one shared day. **Players listed** counts the players included in these sums, not the entire roster. Players without a tribe are excluded from the tribe view and their excluded count is shown.

Percentages compare the leader in the selected view. Switching views keeps your selected page size and returns to page 1, without loading the game pages again. Individual record dates remain available in the player view; the tribe view has no misleading shared record date.

Action buttons use the native game styling. Underlined record values reveal their dates inline.

Use **Go to yourself** to jump to your highlighted player row, or **Go to your tribe** in the tribe view. The button respects your selected page size and is disabled with an explanation if your player or tribe is not listed.

### Sort and filter the rankings

Click a ranking heading to sort all matching rows across pages. Click it again to reverse the order. Scores start highest first, names start alphabetically and distance starts nearest first. Missing values stay last. Sorting preserves each player's or tribe's rank. Select **Rank** after another heading to restore rank order.

Select the funnel beside a heading to filter it. Enter part of a name or tribe tag, or set a minimum, maximum or both for a number. The range includes both endpoints. For example, set the **Points** minimum to 10000 and select **ODA** to see the highest attacking scores among those players.

Column filters combine with search, membership, continent and distance. Each view remembers its own sort and filters while the panel stays open. Use **Clear filter** in a funnel menu to remove that filter. **Clear** beside Search removes the search and column filters for the current view.

### Search and show your tribe

Use **Search + Go** beside the self/tribe jump, or press Enter. In the individual view it matches player names or tribe tags; in Per tribe it matches tribe tags. Matching is case-insensitive. Each view retains its own search while the panel stays open.

In Individual players, select a tribe from the dropdown beside **Members only**. Your own tribe is selected by default and appears first among the tribes. Other tribes follow their combined-total ranking, with labels such as **1. Tribe name** using the same global ranks as Per tribe view. Incomplete previews omit rank numbers until loading finishes. The checkbox starts off and turns the selected-tribe filter on or off. You can choose another listed tribe even if you have no tribe yourself. The filter combines with Search. These controls sit to the right of View and hide in Per tribe view, preserving their selection when you switch back. Cached affiliation data is still the affiliation from the saved snapshot; Refresh updates it.

### Filter players by distance and continent

In **Players**, check **Within distance** and enter a radius in fields. The checkbox starts off, and the radius defaults to 10. The active village coordinates appear beside the radius. The script measures straight-line distance to each listed player's nearest owned village, including your own at distance zero when listed. It includes the boundary and rounds only the displayed distance. Search, tribe and continent filters still apply. You can leave **All continents** selected or choose a continent independently. A player must match both filters when both are active. Their nearest village can be across the continent boundary.

The **Distance** column follows the player's name. Rank reflects the filtered players in nearest-first order. Equal distances share a rank, so two players tied for first are followed by rank 3. Resource percentages and score changes still refer to the world snapshots. Rank changes are hidden in this mode. Uncheck **Within distance** to restore the global resource ranks and keep the selected continent. The panel retains the radius until you close it.

Filtering and changing the radius work locally. The map cache stores public village coordinates by owner. An older cache needs one full refresh or **Map data → Refresh continents** when available. The option also needs the active village coordinates from the game page. A listed player without a known village location is omitted from distance results.

**Continent** starts at **All continents** each launch. The K00–K99 options cover populated continents including barbarian villages. A player matches if the world village export lists at least one village they own there. Full player records, percentages and score changes remain unchanged. Global ranks appear when **Within distance** is off. The control hides in Tribes and does not change tribe totals.

Continents where you own villages are labelled **K54 (you)** and receive bold styling. All your listed continents are marked, using the same cached village membership. [Native option styling varies by browser/operating system](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option#legacy_option_styling), so the text label remains useful even where bold is not displayed. No additional requests are needed.

Use **Load continents** to add the filter to an existing cached ranking without reloading all ranking pages; afterward the button becomes **Refresh continents**. A full Load/Refresh also updates membership after saving the ranking. Membership is cached separately per world and its download time is shown. Opening the panel restores local metadata without fetching the village file. A failed membership refresh keeps the ranking and any prior valid membership usable, with an explicit notice.

Once membership is available, **Map data** holds its timestamp, refresh action and explanation. Loading failures, cancellation and unsaved-data notices remain visible without opening that disclosure.

Continent presence describes the public village export at download time, which can lag changes in the game. It does not identify where historical resources were earned. Players spanning continents can appear in several filters; their records are never split or added twice within one selection.

Search and filtering use the loaded/cached data only. They do not fetch ranking pages or save a filtered cache. World ranks and leader percentages remain the original global values; filtering does not promote the first match to rank 1 or 100%. Page size is preserved, while applying a search/filter returns to page 1. If your own row is hidden by a filter, the self jump explains why it is disabled.

Tribe options are reused during local navigation and filtering. New preview, completed or refreshed data updates their names and ranks.

### Leader comparisons

The plundered record, scavenged record and combined total each show a percentage in parentheses beside the value. Each percentage compares that value with the highest value in its own column across the entire loaded ranking, regardless of the displayed page. Tied leaders show **100%**. For example, `750,000 (75%)` means three quarters of that column's leading record. Percentages use up to two decimals; if every value in a column is zero, the percentage is shown as an em dash.

### Plundered village records

Plundered resources show **resources (percentage of resource leader)**, for example `153,751 (80.53%)`. The adjacent **Villages plundered** column shows the separate best-day count, with its change since the previous snapshot underneath. Hover over, focus or tap the count to see its date. The two resource records each show their own date the same way. Counts do not contribute to resource totals or rank, and village-only players are excluded from the resource ranking. Shared snapshot/date caveats remain in Record information.

### Loading time and controls

Elapsed time is shown during loading and the total duration is shown on completion. Timing includes count discovery, network requests and parsing. Loading actions and the view selector share a spaced, wrapping toolbar. Pagination appears above the table: under the selector for individual players, and below the explanatory/exclusion text for tribes.

**Interval** lists **300, 100, 50 and 25 ms** from high to low, with **50 ms** as the default. **Max requests** lists **64, 32, 18, 6 and 3** from high to low, with **32** as the default. Saved per-world choices take precedence over these defaults. These are trial settings. Settings are remembered per world, captured for each job and locked during loading. Changing them makes no requests and does not invalidate saved rankings. Completion shows the elapsed time, interval and ranking request cap used. Neither interval nor cap is claimed to be an InnoGames-approved limit.

Request starts are separated globally by at least the selected interval, with no more unfinished requests than the selected cap across all categories and pages, including response bodies. The interval controls new starts; the cap limits simultaneous unfinished work when responses slow down. Network/parsing time counts toward the interval. All source pages remain required for a fresh complete ranking. For 402 requests, the start-spacing floor is about 40 seconds at 100 ms versus 120 seconds at 300 ms; response latency, available parallel work and browser work can make either run longer. Today still needs only three independent reads, so higher ranking caps do not add personal requests.

To compare the caps live, keep **100 ms** selected, choose **3**, click **Refresh** and note the completion time. Repeat with **6** and **18** on the same world with the same **Villages** setting. In the Library edition, wait for the next hourly world-refresh allowance between fresh collections. To compare intervals, keep the cap unchanged and compare **300 ms** with **100 ms**. Opening a cached snapshot is not a fresh-load comparison. Network/server conditions and changing source page counts can affect results. Offline equal-workload results and their limits are recorded in [performance-investigation.md](docs/performance-investigation.md).

### Village counts and parallel loading

**Villages** is enabled by default. Turn it off before Load/Refresh to fetch only the two resource rankings. Village cells then say **Not loaded**, rather than showing false zeroes. This can omit 145 of the 402 pages in the earlier example; source counts vary by world.

All categories share the selected request pool and one gate enforcing the selected request interval. Verified pagination permits bounded lookahead. Caps up to 18 retain the existing window of at most six pages per category including the current page, further limited by the global cap. For 32/64, the window is the cap divided by the number of selected source categories, rounded up. This lets several regular categories use the requested capacity while keeping queued lookahead bounded. A remaining category may use fewer slots than the global cap. Responses are validated and consumed in native order. Unverified pagination stays sequential within each category.

Each category begins collection as soon as its own page-count discovery finishes. A discovered count never ends collection by itself: native next links still control traversal, and a newer link into a previously empty boundary requires verification. Cancellation or a fatal source failure stops and drains queued and active work before the run settles. Actual speed gains depend on response latency and available parallel work.

Full and resource-only snapshots are saved separately, so a resource-only refresh never replaces a good full cache. Snapshot notices identify whether village counts are included. Changing the option checks the relevant local cache without network requests; if none exists, the displayed snapshot remains and the next Refresh uses the selected mode. First use defaults to village counts on; subsequent launches restore your choice before cache lookup.

### Loading progress

Temporary network errors, request timeouts and HTTP 429/502/503/504 responses receive at most two retries. Every attempt uses the same selected request-start interval and concurrency limit, with additional 1-second/2-second backoff. Server Retry-After delays are respected across new starts; delays beyond the bounded recovery window stop the run rather than retrying early. Detected authentication/CAPTCHA pages, unexpected response origins and malformed rankings do not retry. Browsers can report both network and blocked-request failures as TypeError; those receive the same bounded recovery without following redirects. Cancel interrupts recovery waits. Exhausted retries preserve the previous complete snapshot; incomplete data never becomes a complete ranking.

The script first attempts to discover how many source pages each category contains using bounded, sequential page probes. Pagination is read only from the native navigation table, so unrelated action links cannot become false next pages. Out-of-range requests clamped to the last page are verified at their actual returned position. It parses localized ranks (including thousands separators) and finds the boundary between the last occupied page and a validated empty page, even when the game retains a mechanical next link. It reuses valid probed pages when collecting the rankings. Once counts are known, progress shows loaded pages out of total pages, both for the current category and overall. Discovery requests are separate from collected-page progress.

The native pages do not always provide a reliable total. If the script cannot verify a denominator, it explicitly reports an unknown total with a reason code and source offset, then follows the normal next-page links. Unrecognized pagination during an optional count probe also falls back to an unknown total; actual ranking collection still stops on a pagination gap. It never substitutes the world's player count for ranking participation. Counts describe the records observed during loading and may change if the game rankings update.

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

The header groups the main actions on the right. **Record information**, **Settings** and **Map data** expand from the status line. Settings includes village-count loading, the request interval and the maximum simultaneous requests. Cancel appears only during a job.

The player view groups the view, tribe, continent and distance controls above the search and navigation row. In **Tribes**, contributor counts occupy the same space. Open **Record information** for details of tribe totals and membership changes. Type a page number between **Previous** and **Next** and press **Go** or Enter. On smaller screens the controls wrap and the ranking table scrolls horizontally within the panel.

The **Library edition** admits one world-data collection per world/browser each hour, following the in-game Script Library Rules read on Beta zz1. Full rankings and standalone map refresh share that allowance; all six public map exports during a full load belong to the same collection. Starts are recorded across tabs/reloads, including cancelled or failed collections. The panel shows when world refresh becomes available. Cached views, local filtering and explicit personal Today refresh remain available; reviewers still need to confirm the interpretation of personal reads, batching and request volume. Library world collection requires working IndexedDB for the persistent limit. Development's separate experimental request controls are unchanged.

Spacing uses compact consistent gaps; empty feedback and hidden controls do not reserve rows. On narrow screens the control groups wrap, while horizontal scrolling stays within the tables.

A shared pool permits up to the selected maximum of 3, 6, 18, 32 or 64 active ranking requests, with the selected minimum start interval (25/50/100/300 ms, default 50 ms) and a 20-second timeout per request. Ranking helper defaults remain three requests and 300 ms; the panel passes its selections explicitly. The hard ceiling is 64. Verified pagination allows bounded lookahead while source rows are still consumed in order. A run stops at 10,000 pages per category, or sooner at the end of each ranking. Count discovery permits up to 30 probes per category. Cancellation, category mismatches, malformed records, repeated players, pagination gaps and request failures prevent publishing partial results. The table defaults to 25 players per output page, with 50, 100 and 250 also available. Page changes use the loaded results and do not request rankings again. These limits are implementation choices pending team review.
