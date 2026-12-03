# Script Library review candidate

## Identity and status

- Script: Combined daily records, candidate **v0.10.8** by Simple Geb.
- Submission artifact: `scripts/library/combined-records.js` on `acceptance`.
- Maintained source: shared modules and explicit edition entries under `src/`. Generated development output: `scripts/combined-records.js`; its hosted launcher and Update feature are not the submission artifact.
- Approval status: **not submitted or approved**. No scripts qualify for `live` yet.
- Freeze the acceptance commit and artifact SHA-256 before submission. Record them with the reviewer reference; do not submit a moving quickbar launcher.

## Function

Reads the native in-a-day scavenging and resource-plunder rankings, joins player IDs and ranks the sum of their best-ever daily resource records. Dates may differ. The villages-plundered ranking supplies a separate count, not part of the resource total. Tribe totals sum listed members' records, not the full tribe roster or a shared calendar day.

The panel provides player/tribe views, local search and pagination, own-player/tribe navigation, per-world settings, complete local snapshots, and player/tribe resource and rank changes against the previous same-mode complete snapshot. The viewer's Today table uses current-day native fields and compares them with their own best-ever records.

The grouped layout keeps primary loading actions in the header, Today above filters, and pagination directly above the ranking table. Settings holds village-count inclusion, interval and concurrency; Map data holds membership maintenance. Both disclosures start closed, preserve their state while browsing and keep failures visible. Layout changes do not change requests, algorithms or stored settings.

An Individual players continent dropdown intersects current village-export presence with tribe/search filters, preserving full player-wide records and global ranks/percentages. It defaults to All each launch, lists only populated continents and hides in Tribes. It is not a measurement of resources earned on a particular continent or historical ownership.

## Requests and proposed review profile

**No numerical request interval or concurrency limit has been verified as approved.** The Library candidate restores the same configurable trial settings as development: **50 ms between starts and 32 simultaneous requests by default**. The selected global start interval and body-inclusive request cap are enforced. The settings are a review proposal, not an InnoGames requirement or approval.

The in-game **Script Library Rules**, read on Beta zz1 on 2026-12-03, explicitly prohibit world-data collection more than once per hour. This is a collection-frequency restriction, not an approved per-request interval/concurrency. The Library edition now shares one persistent hourly allowance across ranking modes and standalone continent refresh. Full ranking plus its map tail is one admitted collection. A started collection consumes the allowance even if cancelled or failed. Atomic IndexedDB admission prevents competing tabs/reloads from starting a second collection; missing or invalid gate storage prevents world collection while retaining cached views and personal Today access. A local timer only re-enables buttons; it makes no requests. Whether personal Today page reads and batched collections satisfy all rule interpretations remains for reviewers to decide.

Library controls offer intervals of **300/100/50/25 ms** and request caps of **64/32/18/6/3**, ordered high to low and defaulting to **50 ms/32 requests**. Saved valid per-world Library preferences take precedence. The hard concurrency ceiling is 64; the job uses the selected pace and cap without changing completeness checks.

- Opening the Library panel restores local data only; it does not automatically request Today values.
- Load/Refresh traverses both complete resource rankings and, by default, the village ranking. Turning villages off omits its full ranking; a missing personal Today village component may require one additional page after collection.
- Refresh today explicitly reads up to three page-zero category pages. A full load reuses its first-page responses where possible.
- Load/Refresh additionally reads `/map/village.txt` once after saving complete rankings. Load/Refresh continents can explicitly read that one file independently. These jobs are serialized with ranking/Today/update work, use the same start pace and have a body-inclusive timeout; they do not retry automatically or poll. Opening restores local membership only. Metadata failure cannot discard the complete ranking.
- Village export reads require a complete HTTP 200 response with no Content-Range and reject redirects, unexpected response URLs and HTML. Streamed payloads are capped at 100 MiB, parsed exports at 1,000,000 rows, with bounded row/name lengths and coordinates 0–999. Malformed or duplicate records invalidate the whole index; no partial membership cache is written.
- Verified count discovery uses bounded probes and reuses their results. Native next links still control complete ordered traversal; unknown counts do not truncate collection.
- Each category is bounded to 10,000 pages and 30 discovery probes: at most 30,090 logical ranking requests for three categories. Each logical read permits at most three actual attempts; Today-only loading permits at most nine attempts.
- Requests time out after 20 seconds. Transient network/timeouts and HTTP 429/502/503/504 receive at most two retries with 1/2-second backoff and respected Retry-After. Server waits above 60 seconds stop instead of retrying early. Detected authentication/CAPTCHA pages, unexpected response origins and parser failures stay fatal.
- Cancel drains queued/active work and retry waits. No gameplay action, automatic polling, premium-feature interaction or account-event reaction is performed.

Please confirm whether one explicitly requested multi-page ranking collection, and the three reads for Refresh today, meet the relevant one-action-per-click interpretation. Reading requests are not asserted to be exempt.

## Submission artifact security

The explicit Library build excludes the development GitHub/CDN bootstrap, panel Update action and their handoff code. Both editions assemble shared modules into readable standalone files; the Library build does not remove features by matching development source text. It makes ranking reads only on the current game origin, with no external runtime dependencies or telemetry. Its settings use a separate namespace so development preferences cannot overwrite Library choices. Configuration remains in the panel, without code edits.

The preference namespace is `sg-combined-records:library-settings:v1:`. Shared sanitized world snapshots remain local data; runtime request settings are separately validated.

Names and record details render as text; remaining native tooltip integration escapes HTML. Private saved game HTML is development input and is excluded from Git. Fixtures use synthetic records. Do not include account credentials or session/village/sitter URLs in the submission package.

## Local storage and accuracy

IndexedDB retains only current and previous sanitized complete snapshots per origin/world and village-count mode. Public player/tribe IDs, names, records and load timestamps are stored; hrefs and session context are not. Links are reconstructed in the current game context. Preferences are local and separately validated; personal Today values are not persisted.

Continent metadata uses a separate IndexedDB cache with one validated snapshot per world origin: populated continent codes, public player IDs, their continent memberships and download time. Village names, coordinates, game URLs and account context are not persisted in that cache. The existing ranking cache schema/history remain unchanged. A missing or invalid membership index never becomes an empty successful filter result.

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
