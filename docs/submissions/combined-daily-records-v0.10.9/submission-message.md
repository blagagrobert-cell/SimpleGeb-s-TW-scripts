# Combined daily records v0.10.9

I’m Simple Geb, the author of Combined daily records. Please review the standalone Library file identified below. You can reach me through [repository issues](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/issues).

| File identity | Value |
| --- | --- |
| Source commit | `5f05c6b645c4c394ca61cf015e5ea0e67ca16a04` |
| File in Git | `scripts/library/combined-records.js` |
| File in ZIP | `combined-records.js` |
| SHA-256 | `0c6087556c7c88dad6c9f3963bb8b26b1de901c7bc9af6de71515e320779b0c6` |

This read-only script ranks players by the sum of their best single-day scavenging and resource-plunder records. The two dates can differ. Tribe totals sum the listed contributors. Players can compare snapshots, view personal Today scores and filter by player, tribe and current continent membership. Village counts and player points are informational. No Premium dependency is intended.

## Requests

The panel opens from local storage. All runtime requests stay on the current game origin. The Library edition has no external loader, updater, polling or telemetry.

- Load or Refresh reads the two resource rankings and optionally the village ranking. It reuses first pages for Today values where possible. With the village ranking disabled it may read one additional personal village page.
- A full collection also requests `/map/player.txt` once for points and `/map/village.txt` once for continent membership. Missing player points display as a dash. An independent continent refresh reads only the village export. Neither export retries automatically.
- The Library records one world-data start per hour per origin in the browser, shared across modes, reloads and tabs. A failed or cancelled start consumes that allowance. Refresh today separately reads up to three category pages.

The proposed default is 50 ms between starts and at most 32 simultaneous requests, counting open response bodies. The panel offers intervals of 300, 100, 50 and 25 ms and caps of 64, 32, 18, 6 and 3. Each ranking has a limit of 10,000 pages and 30 discovery probes, allowing up to 30,090 logical ranking reads across three rankings, plus the two exports. Ranking and Today reads allow up to three attempts each. Requests time out after 20 seconds. Transient errors use one- and two-second backoff, respect Retry-After and stop when the server asks for more than 60 seconds. Today alone allows up to nine attempts.

## Data and review

The script saves up to two complete public snapshots per world and village-count mode in IndexedDB, including player points when available. Continent memberships and settings are stored separately. An interrupted or inconsistent ranking leaves the last complete snapshot intact. Personal Today values, session links and credentials are excluded from storage. The script uses the existing authenticated session through same-origin requests and does not access cookie APIs.

The enclosed evidence covers offline tests only. Please advise on permitted testing scope and any market conditions. Please also confirm whether the proposed request volume, spacing, concurrency, batching, retries, personal reads, two map exports per world load, session use and local storage satisfy your rules.
