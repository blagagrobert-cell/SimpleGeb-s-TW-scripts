# Combined daily records v0.10.13

**Unapproved review candidate.** Simple Geb prepared this version on the [development branch](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/tree/codex/combined-records). Packaging the file leaves the acceptance and live channels unchanged.

## Changes since v0.10.12

- Select a ranking header to sort all matching records across pages. Scores start with the largest value first. Names start alphabetically and distance starts with the nearest village. Select the same header again to reverse the order. Missing scores stay last in both directions. Each row keeps its rank number. Select **Rank** after another column to return to ascending rank order.
- Use the funnel next to a header to match player or tribe text or set an inclusive minimum or maximum for a number. Active filters combine. Players and Tribes keep separate column filters. **Clear** resets the search and column filters for the current view.
- The status and filter rows keep a consistent layout when switching views. The short **Points · 18,458** label is an example of the viewer’s score from the current page. That number stays separate from the public point snapshots in the player table.

Column sorting and filtering run locally alongside the existing search, tribe, continent and distance controls. A full load still reads up to six same-origin map exports for the entire world. The Library counts them and the associated ranking pages as one world collection under the existing hourly limit. Opening or browsing saved rankings needs no network requests.

## Review the exact file

In the ZIP, **`combined-records.js`** contains the readable standalone Library code. `candidate.json` identifies its Git commit, path and SHA-256. Verify that digest before review. Any changes to the code require a new artifact hash and validation.

[Submission text](submission-message.md) describes the requests and local storage. [Requirements](requirements.md) tracks pending decisions. [Guidelines notes](guidelines-notes.md) summarize the rules observed on 3 December 2026.

The offline report in `validation.json` and the accompanying `validation-log.txt` identify the tested bytes. They cover synthetic pagination, a 402-page ranking, player points, opponents defeated, snapshot changes, local restore, page points, record dates on focus, local sorting across pages, independent continent and distance filtering, request controls and cancellation. The packet carries no live compatibility claim.

## Reproduce the packet

From a checkout containing the source commit and packet, use the project's Node.js dependencies and Python 3.

```sh
python3 tools/prepare-submission.py --stage
node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.13/combined-records.js
python3 tools/prepare-submission.py
```

The validator writes fresh measurements to this directory. The final command verifies the evidence against the manifest and writes `artifacts/submissions/combined-daily-records-v0.10.13-submission.zip`. Rebuilding from the same committed evidence requires only the final command.

Before submission, check the current rules and testing permissions, verify the exact artifact in an authorized environment and confirm the request profile with reviewers. The author must review and accept the licence and submit manually. Record approval and its scope under the [approval workflow](../../approval-workflow.md).
