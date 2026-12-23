# Combined daily records v0.10.17

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.16

- A full ranking must include every player identified on a page used to estimate the page count. This also applies when tied ranks or unexpected navigation make the page position unclear. Missing players stop the collection and leave the last complete ranking intact.
- On upgrade, the script checks the times of recent rankings and the map once. It preserves any remaining hourly wait even if the previous panel closed while the map was loading. If the check fails, world actions stay blocked until a successful local retry on focus or reopen.
- **Clear older history** notifies other open tabs through BroadcastChannel where supported. Tabs showing the affected village-count mode drop deleted comparisons and keep newer unsaved rankings visible. **Record information** can show a valid previous record date even when the statistics lack comparable scores.
- After editing the distance radius, the first click on a heading or navigation control still works. When a new page fits the available space, the table can return from stacked values to columns.
- **Today** checks server times separately for each category before replacing a saved reading. A valid same-day change on the game page can still appear after cancellation. The panel resumes reading a score after a temporary placeholder and stops using personal scores if it detects a change of player, world or account-sitting status.

Both editions open without requesting game data. Each world collection requires the player’s confirmation and shares one hourly limit across both editions, ranking modes and tabs. **Refresh today** explicitly reads up to three personal category pages. A full ranking collection can reuse the personal scores on its first pages. Quick Refresh and map-only operations do not request Today data. A server pause during a public export stops further downloads in that collection.

## Comparisons

**Since last full snapshot** is the default. Record changes use the two most recent full snapshots for the same world and village-count mode. After a Quick Refresh, statistics compare with the latest full snapshot where both readings contain values for the same player and score. Quick Refresh never advances the record comparison.

For **24 hours**, **7 days** or **30 days**, the panel counts back from the latest record and statistics observations separately. It selects the nearest saved observation at or before each target, up to 24 hours earlier. Older entries are retained around gaps so reducing storage does not unnecessarily remove an available comparison. Missing data stays unavailable.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

Consult the generated `validation.json` and `validation-log.txt` for the tested bytes and results of the offline cases. Verify them before review. Live testing, licence acceptance, submission and game-team approval remain pending.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.17/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.17-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
