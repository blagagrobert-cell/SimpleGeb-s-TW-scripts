# Combined daily records v0.10.13

I’m Simple Geb, the author of Combined daily records. Please review the standalone Library file identified below. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `a1d1e15e759b34ac19872c80157977712a0510bc` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `8372c7f1e9a342cb23ba4772086e5837cf1d85bc2169489acfb370b8e153c5eb` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The two dates can differ. Tribe totals sum the listed contributors. Players can compare snapshots, view personal Today scores and filter by player, tribe and current continent membership. Village counts, points and opponents-defeated scores are informational. The player view shows points and the four opponents-defeated scores with changes from the previous complete snapshot in the same mode. A missing score stays unavailable and the script skips comparisons for it. No Premium dependency is intended.

The panel keeps the status and filter rows aligned across Players and Tribes. Ranking headers sort all matching records before pagination. Rank numbers stay with the original rows. Header filters combine text matches and inclusive numeric bounds independently in each view. Sorting and filtering make no requests.

Players can hover, focus or tap each resource or village record for its date. The short Points label follows the viewer’s own score on the visible game page when available. This separate display leaves the saved points and comparisons unchanged. The separate **Within distance** checkbox filters and ranks players by their nearest village to the active village. It can be combined with the continent selector. These interactions use local data and make no requests.

## Requests

The panel opens from local storage. All runtime requests stay on the current game origin. The Library edition has no external loader, updater, polling or telemetry.

- Load or Refresh reads the two resource rankings and optionally the village ranking. It reuses first pages for Today values where possible. With the village ranking disabled it may read one additional personal village page.
- A full collection reads up to six public map exports once each. `/map/player.txt` supplies points. `/map/kill_att.txt`, `/map/kill_def.txt` and `/map/kill_sup.txt` supply attacker, defender and supporter scores. The total comes directly from `/map/kill_all.txt`. The script matches players by ID. `/map/village.txt` supplies continent membership.
- An independent continent refresh reads only the village export. The script makes no per-player requests or automatic retries for these files.
- The Library records one world-data start per hour per origin in the browser, shared across modes, reloads and tabs. A failed or cancelled start consumes that allowance. Refresh today separately reads up to three category pages.

The proposed default is 50 ms between starts and at most 32 simultaneous requests, counting open response bodies. The panel offers intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each ranking has a limit of 10,000 pages and 30 discovery probes, allowing up to 30,090 logical ranking reads across three rankings, plus up to six exports. Ranking and Today reads allow up to three attempts each. Requests time out after 20 seconds. Transient errors use one- and two-second backoff, respect Retry-After and stop when the server asks for more than 60 seconds. Today alone allows up to nine attempts.

## Data and review

The script saves up to two complete public snapshots per world and village-count mode in IndexedDB, including available player points, opponents-defeated scores and record dates. A separate local map cache stores public player IDs, continent memberships, compact public village coordinates by owner and the download time. It excludes village names, village IDs and private context. Settings are stored separately.

An interrupted or inconsistent ranking leaves the last complete snapshot intact. Personal Today values, session links and credentials are excluded from storage. The script uses the existing authenticated session through same-origin requests and does not access cookie APIs.

The enclosed evidence covers offline tests only. Please advise on permitted testing scope and any market conditions. Please also confirm whether the proposed request volume, spacing, concurrency, batching, retries, personal reads, six map exports per world load, session use and local storage satisfy your rules.
