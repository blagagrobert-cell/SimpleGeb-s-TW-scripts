# Combined daily records v0.10.15

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.14

- The panel header displays **Made by Simple Geb** beside the version.
- Both editions share the latest successful complete **Today** reading in this browser’s `localStorage`, keyed by game origin, world and player. Restoration requires a matching verified server day. Account-sitting URLs and missing player identity disable both saving and restoration.
- The initial native page score leaves a restored row unchanged. A subsequent score change on the page can update that category on screen for the same server day. The saved row stays intact. No game requests are made on opening and scores from different server days are never combined.
- The personal entry excludes names, URLs, credentials and sitter details. Personal Today values stay outside the public comparison history and cross-tab messages.

**Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. Full, quick and map-only refreshes retain their shared hourly world collection limit.

## Comparisons

**Since last full snapshot** is the default. Record changes use the two most recent full snapshots for the same world and village-count mode. After a Quick Refresh, statistics compare with the latest full snapshot. Quick Refresh never advances the record comparison.

The other choices cover **24 hours**, **7 days** or **30 days**. The script counts back from the latest record and statistic observations separately. It selects the nearest saved observation at or before each target, up to 24 hours earlier. The panel shows actual comparison dates and leaves missing comparisons unavailable. All history is local. Earlier observations become less frequent as the browser compacts the history.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

The generated `validation.json` and `validation-log.txt` identify the tested bytes and report the offline cases that ran. Verify the results before review. No live compatibility or approval is claimed.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.15/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.15-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
