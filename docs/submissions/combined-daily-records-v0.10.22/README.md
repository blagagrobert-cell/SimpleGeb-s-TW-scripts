# Combined daily records v0.10.22

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.21

1. A page listing players must contain complete pagination markup. A cut-off response cannot pass as the last page.
2. A server pause detected while the browser can still cancel a pending hourly start leaves the hour available. A committed start still counts.
3. Today skips known personal-best labels in English, French, Dutch and Japanese. Other wording and languages still need verification.
4. Request spacing starts at the actual fetch, after local storage checks.
5. An HTTP-date Retry-After delay uses the response’s Date header when valid. The local clock is the fallback.
6. If a map refresh fails during a village switch, the panel recalculates distances and row order from the saved map.
7. Profile links prefer the active village ID from game data, including on reopening. They fall back to the page address.
8. The panel remembers a valid server date before the clock is ready, so a score on an old page cannot acquire a new date on reopening.
9. A conflicting score at the same server second cannot replace a complete Today row saved by another tab when the script detects the intervening write. Simultaneous `localStorage` writes can still race.
10. After a history cleanup, refocusing a tab can restore a valid comparison if the first local lookup failed.
11. The latest valid preceding full ranking in the same mode can be an unsaved result. It serves as a reference only while the panel stays open.
12. If a save finishes while the panel is being reopened on the same page, the new panel can display the final outcome.
13. Time-based comparison dates come from readable observations. The panel skips missing or damaged entries within the permitted window.
14. A failed-save warning follows the result it belongs to when switching rankings.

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
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.22/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.22-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
