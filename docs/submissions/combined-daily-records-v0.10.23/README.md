# Combined daily records v0.10.23

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.22

1. **Full Refresh** stops when it detects a login or verification page, including on the extra personal read with **Villages** off. HTTP 401 and 403 also stop the collection during optional downloads. The previous snapshot remains available and an hourly start that already committed still counts.
2. **Refresh today** retains newer same-day on-page scores after a failure or cancellation. The panel checks each category against the complete saved reading and recalculates the total. Only complete reads enter storage.
3. **Within distance** ranks the matching players consistently across Search and column filters. Equal distances share a rank. The Rank filter selects positions without renumbering them. Turning distance off restores the world ranks.

Both editions open without requesting game data. Each world collection requires the player’s confirmation and shares one hourly limit across both editions, ranking modes and tabs. **Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. A server pause during a public export stops further downloads in that collection.

## Comparisons

**Since last full snapshot** is the default. Record changes use the two most recent complete readings for the same world and village-count mode. An in-memory reference is labelled as unsaved. After a Quick Refresh, statistics compare with the latest full snapshot. A change requires a score for the same player and category in both readings. Quick Refresh never advances the record comparison.

For **24 hours**, **7 days** or **30 days**, the panel counts back from the latest record and statistics observations separately. It selects the nearest eligible reading at or before each target, up to 24 hours earlier. Statistics need at least one player with a value for the same score category in both observations. Zero counts. Missing data stays unavailable.

The personal score parser recognizes known historical phrases such as “personal best”, “personal record”, “record personnel”, “persoonlijk record” and “自己ベスト”. Current-day score labels can still be localized. The checks do not establish coverage of every translation.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

Consult the generated `validation.json` and `validation-log.txt` for the tested bytes and results of the offline cases. Verify them before review. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.23/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.23-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
