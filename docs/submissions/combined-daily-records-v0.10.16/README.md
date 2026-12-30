# Combined daily records v0.10.16

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.15

- **Load rankings**, **Full Refresh**, **Quick Refresh** and map updates ask for confirmation. Each prompt describes what will change and explains the shared one-hour limit. Declining leaves the allowance available. Quick Refresh checks the selected village-count mode and saved roster before consuming the hour.
- **Record information** shows how many listed players have a value for Points, ODA, ODD, ODS and OD total. A published zero counts as a reading. The comparison table gives the actual record and statistics dates for each period or marks a date unavailable.
- **Settings** shows the number of local readings and an estimate of ranking storage for the displayed village-count mode. **Clear older history** requires confirmation and only removes older comparisons for that world and mode. It keeps the current full ranking, its latest Quick Refresh, the other mode, map, personal Today reading and hourly limit.
- The distance filter waits 175 ms after the last edit. Press Enter or leave the field to apply the change immediately. Page navigation reuses the filtered and sorted rows and keeps the table in place.
- Both passive and fetched personal scores reject hidden or unexpected score markup. Reopening the same page after midnight cannot give a previously observed score a new day. A newer native change during a refresh can update the display after it finishes. Only complete readings qualify for the personal cache. A late response cannot replace a newer saved reading from a different tab.

Both editions open without requesting game data. **Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. A server pause during a public export stops further downloads in that collection.

## Comparisons

**Since last full snapshot** is the default. Record changes use the two most recent full snapshots for the same world and village-count mode. After a Quick Refresh, statistics compare with the latest full snapshot. Quick Refresh never advances the record comparison.

For **24 hours**, **7 days** or **30 days**, the panel counts back from the latest record and statistics observations separately. It selects the nearest saved observation at or before each target, up to 24 hours earlier. Older entries are retained around gaps so reducing storage does not unnecessarily remove an available comparison. Missing data stays unavailable.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

Consult the generated `validation.json` and `validation-log.txt` for the tested bytes and results of the offline cases. Verify them before review. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.16/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.16-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
