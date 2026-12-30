# Combined daily records v0.10.14

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.13

- **Quick Refresh** updates player points, four opponents-defeated statistics and the village map from six public exports. It needs a saved complete ranking and does not change player or tribe records, resource ranks or the roster.
- **Load rankings** and **Full Refresh** collect the selected native rankings and up to six exports. A map-only refresh reads just the village export.
- Both editions share one hourly world collection allowance across actions, village-count settings and same-world tabs in the same browser profile. Failed or cancelled starts count. The countdown never triggers a request.
- Separate freshness indicators cover records, statistics, the map and Today. Opening the panel restores local data and can show an existing personal category from the game page. **Refresh today** explicitly reads up to three personal category pages. The script does not poll.
- The panel can share local updates across same-world tabs where BroadcastChannel is available. It keeps personal scores on the current page.
- The ranking adjusts to the available width. On narrow screens, each player or tribe has labelled values and an expandable **Sort & filter** control.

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
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.14/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.14-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
