# Acceptance and approved live releases

| Channel | Contents | Meaning |
| --- | --- | --- |
| `codex/combined-records` | Development source, tests and tooling | Unapproved development/testing work |
| `release/combined-records` | CI-validated development release pointer | Code checks passed; **not game approval** |
| `acceptance` | Readable Library candidates and submission evidence | Preparing or awaiting approval; **not approved** |
| `live` | Only exact versions with recorded game-team approval | Approved only within the recorded scope/conditions |

No script currently has approval evidence, so `live` starts without scripts. Its name must not imply that development code has been approved. The existing marked latest quickbar remains a development/testing launcher and must not silently follow or promote `acceptance`/`live`.

## Prepare a candidate

The [v0.10.13 review packet](submissions/combined-daily-records-v0.10.13/README.md) pins a commit on the task branch. Building the ZIP leaves both `acceptance` and `live` unchanged. When the owner decides to advance the candidate, verify that the acceptance copy matches the reviewed SHA-256.

1. Make and narrowly validate changes on the task branch. Generate both readable standalone outputs from `src/` with `npm run build`; the Library artifact is `scripts/library/combined-records.js`.
2. Verify the standalone artifact offline. Check for same-origin ranking and map reads, local-only opening, panel controls, isolated preferences, request bounds, complete traversal, cancellation and cache integrity. Confirm that all six exports share one hourly world collection. Check player points and opponents-defeated changes against the last complete snapshot, including missing values. Verify that sorting across pages keeps each player's rank and that column filters work independently in each view. Sorting, filtering, displaying record dates and following the viewer's page points should make no extra requests.
3. Update [the candidate notes](script-library-review.md) and record version, acceptance commit, artifact SHA-256, build/check commands and results. Mark unknown or untested items explicitly.
4. Put the candidate and evidence on `acceptance`; freeze the exact artifact for submission. Changing code afterward creates a new candidate/hash that needs review.
5. Read the full Beta zz1 submission guidelines, request any necessary testing permission, and record compatibility/performance evidence before describing those gates as complete.

The candidate defaults to 50 ms between request starts and 32 concurrent requests. Its panel offers intervals of 300/100/50/25 ms and caps of 64/32/18/6/3, matching development. These are trial options submitted for review, not approved limits. The current public sources do not publish a numerical rate that can be asserted as approved. Reviewers must decide whether these settings, pagination batching and retry behavior are acceptable.

The in-game Script Library Rules were read on Beta zz1 on 2026-12-03. They explicitly prohibit collecting world data more than once per hour; the Library candidate therefore enforces a persistent shared hourly admission guard. This observed collection restriction does not approve any particular per-request spacing, concurrency, batching, personal-page reads or total volume. The historical [frozen v0.10.7 submission evidence](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts/blob/acceptance/docs/submissions/combined-daily-records-v0.10.7/README.md) records the earlier fixed 300 ms/3 profile; it does not identify the current configurable candidate. Author licence acceptance and final submission remain manual steps.

Generate and narrowly verify the candidate after changing shared source, edition configuration or version:

```sh
npm run build
npm run check
node --test tests/library-artifact.test.cjs
sha256sum scripts/library/combined-records.js
```

Run the relevant source regression checks too. Commit both generated files with their source and evidence; `npm run check` rejects stale outputs. Library-only build/check convenience commands remain available. See [development structure](development.md).

## Submit without implying approval

Use the Beta zz1 in-game submission route. A useful submission message is:

> **Combined daily records — v[version]**
>
> Author/contact: [creator and contact route]. Candidate commit: [SHA]. Artifact: [path and SHA-256].
>
> This read-only script combines personal best-ever scavenged and plundered resource records, with player/tribe rankings, optional village details, Today values and local snapshot comparisons. Record dates may differ; tribe totals cover listed contributors.
>
> Requests are same-origin. Load or Refresh traverses the selected native rankings and reads up to six public map exports for points, opponents defeated and continent membership. Refresh today reads up to three category pages. The proposed bounds are [interval, concurrency, retries, timeout and page/probe bounds]. Opening the Library panel restores local data only.
>
> Local storage: [public snapshot/settings fields, separation, retention and failure behavior]. Evidence: [checks and authorized runtime results]. Known limitations: [untested layouts/worlds/languages and open issues].
>
> Please confirm the request/batching profile, compatibility expectations and any market-specific conditions.

Do not include private game HTML, session URLs, credentials or private support conversations without permission.

## Promote only after approval

Before a script is added to `live`, record:

- Script name, approved version and exact artifact SHA-256.
- Acceptance/source commit identifying the submitted bytes.
- Approval reference, decision date and applicable market/world scope.
- Reviewer conditions, accepted request limits and any expiry/review requirements.
- Owner authorization and a reviewed promotion containing those exact approved bytes.

Promotion is manual. CI success, publishing a development release, opening a PR or copying a branch does not approve or promote a script. Do not merge or publish altered bytes under an existing approval; prepare a new acceptance candidate and follow the team's update process.

Keep the development bootstrap and panel-update protocols available for existing development users. Never relabel that channel as approved or use it to bypass the `live` promotion gate.
