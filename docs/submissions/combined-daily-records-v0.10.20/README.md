# Combined daily records v0.10.20

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.19

1. Full Refresh waits until the saved ranking lookup finishes.
2. Opening can show a saved ranking from the other **Villages** setting without changing the next refresh preference.
3. A cleanup notice queued during Full Refresh preserves the newly saved comparison.
4. The compact history tracks each score category separately, including zero, within 256 readings per world and setting.
5. The panel discards a native Today score that belongs to a different player or sitter context, even across a relaunch.
6. Changing categories requires a new score. Separate page values cannot be combined into a complete Today row.
7. A failed or cancelled personal read can restore the prior same-day display and its original age, even without storage.
8. Changing player or sitter clears personal highlights and continent ownership labels. Shortcuts to your player or tribe stay disabled until reload.
9. Distance filtering rechecks the active village on the page without downloading the map again.
10. The original 20-second request deadline also bounds cleanup of rejected ranking and Today responses. Cancel can interrupt cleanup.
11. Score parsing rejects mixed thousands separators and line breaks while preserving native number formatting. Public exports also reject a blank Content-Range header.

Both editions open without requesting game data. Each world collection requires the player’s confirmation and shares one hourly limit across both editions, ranking modes and tabs. **Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. A server pause during a public export stops further downloads in that collection.

## Comparisons

**Since last full snapshot** is the default. Record changes use the two most recent full snapshots for the same world and village-count mode. After a Quick Refresh, statistics compare with the latest full snapshot. A change requires a score for the same player and category in both readings. Quick Refresh never advances the record comparison.

For **24 hours**, **7 days** or **30 days**, the panel counts back from the latest record and statistics observations separately. It selects the nearest eligible reading at or before each target, up to 24 hours earlier. Statistics need at least one player with a value for the same score category in both observations. Zero counts. Missing data stays unavailable.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

Consult the generated `validation.json` and `validation-log.txt` for the tested bytes and results of the offline cases. Verify them before review. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.20/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.20-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
