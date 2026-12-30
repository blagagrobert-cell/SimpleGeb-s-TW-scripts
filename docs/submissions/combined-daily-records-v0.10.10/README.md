# Combined daily records v0.10.10

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.9

The Players table adds four columns for opponents defeated. **ODA** shows the score as attacker, **ODD** as defender and **ODS** as supporter. **OD total** uses the separate public total. Each column and **Points** shows the change since the preceding complete snapshot of the same world and village-count mode when both values are known.

A dash means unavailable. A published zero stays visible. Older snapshots can still supply points while lacking opponents-defeated values. The public exports can lag the game or differ in update time. These values do not change resource totals, rankings or tribe calculations.

- **Your points on this page** follows the viewer’s points when the game updates the visible page. This local display leaves the export values and their saved changes intact.
- **Record dates** appear when you hover, focus or tap a player’s plundered resources, villages plundered or scavenged resources. Each value keeps its own date in the saved snapshot. The two separate date columns have been removed.
- **Within distance** in the Continent dropdown ranks players by the distance from the active village to their nearest village in the public village export. Adjust the radius in fields to include players at or inside that distance. The calculation uses cached coordinates, so older map caches need one normal map or full refresh when eligible. Resource scores remain player-wide.

A full load reads up to six same-origin map exports for the entire world. The Library counts them and the associated ranking pages as one world collection under the existing hourly limit. Opening or browsing saved rankings needs no network requests.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

The offline report in `validation.json` and the accompanying `validation-log.txt` identify the tested bytes. They cover synthetic pagination, a 402-page ranking, player points, opponents defeated, snapshot changes, local restore, page points, record dates on focus, cached distance filtering, request controls and cancellation. The packet carries no live compatibility claim.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.10/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.10-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
