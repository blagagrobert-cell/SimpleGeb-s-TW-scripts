# Combined daily records v0.10.12

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.11

The compact header groups the main actions on the right, with record information, settings and map details on the status line. The Today table fills the panel and switches to a label and value list on small screens. The separate distance checkbox and radius sit alongside the other filters. Search and paging controls share one row where space permits. The current page number doubles as a jump field.

The continent filter matches players who have a village on the selected continent. The distance filter considers each player's nearest village across all continents. Both filters use the cached village map. Search and tribe filters still apply. Older maps without coordinates need a map refresh or a full collection when eligible.

A full load reads up to six same-origin map exports for the entire world. The Library counts them and the associated ranking pages as one world collection under the existing hourly limit. Opening or browsing saved rankings needs no network requests.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

The offline report in `validation.json` and the accompanying `validation-log.txt` identify the tested bytes. They cover synthetic pagination, a 402-page ranking, player points, opponents defeated, snapshot changes, local restore, page points, record dates on focus, independent continent and distance filtering, request controls and cancellation. The packet carries no live compatibility claim.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.12/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.12-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
