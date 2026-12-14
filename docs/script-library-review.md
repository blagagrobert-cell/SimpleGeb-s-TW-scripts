# Script Library review candidate

## Identity and status

Simple Geb prepared [Combined daily records v0.10.13](submissions/combined-daily-records-v0.10.13/README.md) on `codex/combined-records` for review. The packet identifies the exact `scripts/library/combined-records.js` commit and SHA-256. Preparing it leaves `acceptance` and `live` unchanged. The author has yet to submit the candidate for approval.

Shared modules and explicit edition entries under `src/` generate both standalone scripts. Use the Library file for submission. The development file `scripts/combined-records.js` includes a hosted launcher and Update feature for testing.

## Function

Reads the native in-a-day scavenging and resource-plunder rankings, joins player IDs and ranks the sum of their best-ever daily resource records. Dates may differ. The villages-plundered ranking supplies a separate count, not part of the resource total. Tribe totals sum listed members' records, not the full tribe roster or a shared calendar day.

The panel provides player/tribe views, local search and pagination, own-player/tribe navigation, per-world settings, complete local snapshots, and player/tribe resource and rank changes against the previous same-mode complete snapshot. The viewer's Today table uses current-day native fields and compares them with their own best-ever records.

In the player view, **Points** appears between **Rank** and **Player**. The four final columns show opponents defeated as attacker (**ODA**), defender (**ODD**), supporter (**ODS**) and the separately published **OD total**. Each of these five statistics compares the current value with the previous complete snapshot in the same world and village-count mode. Missing values display an em dash and are excluded from change calculations. A reported zero remains visible. Older snapshots may lack some of the values.

These are public scores by player ID. The exports can lag the game or update at different times. The panel reads the total directly from its own export. These scores have no effect on resource totals, rank or tribe calculations.

The short **Points** label in the header displays the viewer’s score from the current game page. A local observer follows changes to `#rank_points` when available. It makes no requests and leaves the saved player points and snapshot comparisons untouched.

Hover, focus or tap a player's plundered resources, villages plundered or scavenged resources to see that value's own record date. The three dates remain in the snapshot. The table no longer needs separate date columns.

The panel keeps loading actions in the header, Today above the filters and pagination directly above the ranking table. The status and filter rows stay aligned when switching between Players and Tribes. Settings holds village-count inclusion, interval and concurrency. Map data controls membership refresh.

Ranking headers sort every matching record before pagination. Rank starts in ascending order. Selecting a score header puts the highest values first. Selecting it again reverses the order. Missing scores stay last and each row keeps its original rank number. The selected header exposes its sort direction to assistive technology.

The funnel beside each available header opens a text match for names and tribes or inclusive numeric bounds for scores and other numbers. Multiple active filters combine with the existing search and view controls. Players and Tribes keep separate column filters. **Clear** resets the search and column filters for the current view. Filtering, sorting and paging use the loaded data without new requests.

An Individual players continent dropdown intersects current village-export presence with tribe/search filters, preserving full player-wide records and global ranks/percentages. It defaults to All each launch, lists only populated continents and hides in Tribes. It is not a measurement of resources earned on a particular continent or historical ownership.

The **Within distance** checkbox starts off and uses the active village as the center. It works independently of the continent dropdown. A player must satisfy every active filter. Clearing the checkbox retains the selected continent and restores resource ranks. The user can set the radius in fields. A player qualifies if their nearest village in the cached public export falls inside that radius or on its boundary. Distance ranking is local to this view. The resource metrics keep their player-wide values. Changing the radius makes no requests. Older map caches need a normal map refresh or full collection when the hourly allowance permits.

## Requests and proposed review profile

**No numerical request interval or concurrency limit has been verified as approved.** The Library candidate restores the same configurable trial settings as development: **50 ms between starts and 32 simultaneous requests by default**. The selected global start interval and body-inclusive request cap are enforced. The settings are a review proposal, not an InnoGames requirement or approval.

The in-game **Script Library Rules**, read on Beta zz1 on 2026-12-03, explicitly prohibit world-data collection more than once per hour. This is a collection-frequency restriction, not an approved per-request interval/concurrency. The Library edition now shares one persistent hourly allowance across ranking modes and standalone continent refresh. Full ranking plus its map tail is one admitted collection. A started collection consumes the allowance even if cancelled or failed. Atomic IndexedDB admission prevents competing tabs/reloads from starting a second collection; missing or invalid gate storage prevents world collection while retaining cached views and personal Today access. A local timer only re-enables buttons; it makes no requests. Whether personal Today page reads and batched collections satisfy all rule interpretations remains for reviewers to decide.

Library controls offer intervals of **300/100/50/25 ms** and request caps of **64/32/18/6/3**, ordered high to low and defaulting to **50 ms/32 requests**. Saved valid per-world Library preferences take precedence. The hard concurrency ceiling is 64; the job uses the selected pace and cap without changing completeness checks.

- Opening the Library panel restores local data only; it does not automatically request Today values.
- Load/Refresh traverses both complete resource rankings and, by default, the village ranking. Turning villages off omits its full ranking; a missing personal Today village component may require one additional page after collection.
- Refresh today explicitly reads up to three page-zero category pages. A full load reuses its first-page responses where possible.
- Each full Load or Refresh requests up to six same-origin map files, once each. Before saving the ranking, the panel reads `/map/player.txt` for points and `/map/kill_att.txt`, `/map/kill_def.txt`, `/map/kill_sup.txt` and `/map/kill_all.txt` for opponents defeated. Then it reads `/map/village.txt` for continent membership. All six share the same hourly world collection and request pacing. Each has a timeout covering the response body and no automatic retry. A standalone continent refresh reads only the village file. A missing export does not invalidate complete resource rankings.
- Village export reads require a complete HTTP 200 response with no Content-Range and reject redirects, unexpected response URLs and HTML. Streamed payloads are capped at 100 MiB, parsed exports at 1,000,000 rows, with bounded row/name lengths and coordinates 0–999. Malformed or duplicate records invalidate the whole index; no partial membership cache is written.
- Count discovery uses bounded probes and reuses their results. Native next links control ordered traversal even with unknown totals. Unexpected ranking notices, malformed offsets, impossible numeric rank gaps and early ends contradicted by later occupied pages prevent publication.
- Each category is bounded to 10,000 pages and 30 discovery probes: at most 30,090 logical ranking requests for three categories. Each logical read permits at most three actual attempts; Today-only loading permits at most nine attempts.
- Requests time out after 20 seconds. Transient network/timeouts and HTTP 429/502/503/504 receive at most two retries with 1/2-second backoff and respected Retry-After. Server waits above 60 seconds stop instead of retrying early. Detected authentication/CAPTCHA pages, unexpected response origins and parser failures stay fatal.
- Cancel drains queued/active work and retry waits. No gameplay action, automatic polling, premium-feature interaction or account-event reaction is performed.

Please confirm whether one explicitly requested multi-page ranking collection, and the three reads for Refresh today, meet the relevant one-action-per-click interpretation. Reading requests are not asserted to be exempt.

## Submission artifact security

The explicit Library build excludes the development GitHub/CDN bootstrap, panel Update action and their handoff code. Both editions assemble shared modules into readable standalone files. The Library makes ranking and public map reads only on the current game origin, with no external runtime dependencies or telemetry. Its settings use a separate namespace so development preferences cannot overwrite Library choices. Configuration remains in the panel, without code edits.

The preference namespace is `sg-combined-records:library-settings:v1:`. Shared sanitized world snapshots remain local data; runtime request settings are separately validated.

Names and record details render as text; remaining native tooltip integration escapes HTML. Private saved game HTML is development input and is excluded from Git. Fixtures use synthetic records. Do not include account credentials or session/village/sitter URLs in the submission package.

## Local storage and accuracy

IndexedDB retains the current and previous sanitized complete snapshots per origin/world and village-count mode. Each snapshot stores public player and tribe IDs, names, records, available points and opponents-defeated scores, and the load timestamp. Links are reconstructed in the current game context. Preferences are local and separately validated. Personal Today values, session context and URLs are excluded from storage.

Map metadata uses a separate IndexedDB cache with one validated snapshot per world origin. It stores populated continent codes, public player IDs, their continent memberships, compact public village coordinates grouped by owner and the download time. Village names, village IDs, game URLs and private account context are excluded. The active village location comes from the current page. A missing or invalid map index cannot produce a valid empty filter result.

Refresh keeps the previous complete view visible. Failed/cancelled or incomplete loads cannot replace complete cached data. Preview ranks/percentages and missing values are explicitly provisional. Global competition ranks and previous-snapshot changes are independent of local filters. Historical tribe comparisons use each snapshot's membership, so changes can include membership changes.

Today's components require a valid common server day. Valid single-digit server hours are normalized, but invalid/missing clocks never fall back to the browser clock. The previously reported midnight-format cause was not confirmed from live raw HTML; the supported format fix has offline regression coverage.

## Evidence and remaining gates

- Development correctness, cache, comparison, retry, cancellation and update checks are recorded in [verification.md](verification.md).
- Regenerate and validate the **actual Library artifact** with `npm run build:library`, `npm run check:library` and `node --test tests/library-artifact.test.cjs`. These check no external requests, no automatic Today reads, separated settings and enforced profile bounds. Record the results against the submitted commit; development checks alone are insufficient.
- The in-game **Script Library Rules** have now been read in an existing authenticated Beta session, at **Settings → Community Scripts Author → Script Library Rules**. The hourly restriction triggered the v0.10.7 revision. The remaining exact-form requirements and author licence acceptance must be checked at manual submission; no form was submitted or agreement accepted here.
- Obtain permission for the relevant test environment and record representative runtime/world/language behavior, performance, Today values (including midnight), cache restore and cancellation. Do not claim universal live compatibility.
- Ask reviewers to accept or revise the proposed request profile and batching behavior.
- Submit the frozen candidate through Beta zz1 in-game. Record the decision, exact artifact hash/version, market/world scope and any conditions before promotion to `live`.

## Sources checked 2026-12-03

- [Official Script Library FAQ and review criteria](https://support.innogames.com/kb/TribalWars/en_DK/6023): submission route, in-game configuration, no third-party requests, security and performance review.
- [English International rules](https://www.tribalwars.net/en-dk/page/rules): approval, accessible/unobfuscated source and one-action-per-click rules. No approved numeric spacing/concurrency was found there.

The [approval workflow](approval-workflow.md) governs repository channels. A green build or an acceptance branch is not game-team approval.

The observed in-game rules also prohibit cookie use, automatic/account-reactive requests, excessive requests, third-party servers, Premium replication/exchange interaction, bot-check interference and multi-action clicks outside specified renaming exceptions. The script does not read/write cookie APIs; authenticated same-origin fetch uses the existing browser session, whose treatment requires reviewer confirmation. Official hosting, a meaningful description, in-game configuration, requested-market compliance and author licence acceptance are submission requirements. These findings are recorded in the prepared submission evidence without publishing private page/session data.
