# Review evidence for v0.10.13

The source commit and SHA-256 in `candidate.json` identify the Library file. `validation.json` records each offline case, result and limitation. `validation-log.txt` includes the artifact tests. The table separates observed behavior from pending decisions.

| Area | Evidence | Pending review |
| --- | --- | --- |
| Source and configuration | Readable standalone file with in-panel settings. No updater, bootstrap or third-party requests in this edition. | Confirm live layout and configuration on intended worlds. |
| Explicit reads | Opening restores cached data locally. Load or Refresh starts collection. Refresh today starts personal reads. | Confirm the one-action-per-click interpretation for batches, retries and personal reads. |
| Hourly world limit | Rankings, their six map exports and independent continent refresh use the same persistent allowance. Offline checks cover competing tabs, reloads, cancellation, storage failure and the hourly boundary. | Confirm treatment of personal Today reads and one collection containing six exports. |
| Request volume | Default spacing is 50 ms with up to 32 simultaneous requests. Settings allow 300/100/50/25 ms and caps of 64/32/18/6/3. Page, probe and retry bounds appear in the [submission text](submission-message.md). | Ask reviewers to accept or revise the spacing, concurrency, retry policy and total volume. |
| Ranking integrity | The validator exercises 402 synthetic pages and separately tests invalid pagination, numeric rank gaps, unexpected notices and an early empty page despite later records. | Check representative real navigation layouts and language variants. |
| Points and opponents defeated | The validator joins scores by player ID and checks the four player columns, the separate published total, missing values versus zero, snapshot differences and local restore. Combined resource scores remain unchanged. | Verify map export availability and freshness on intended worlds. |
| Ranking headers | The validator sorts points in both directions, checks missing scores stay last, verifies ranks remain attached to players and restores rank order. It also checks sorting across a multi-page ranking without new requests. | Verify keyboard and pointer interaction with sort controls and combined text and numeric column filters in both views. |
| Page points and record dates | The validator checks the short Points label after changing the viewer’s points on a synthetic page, focuses all three player record controls and checks that these operations make no requests. The record dates persist in the snapshot. | Check available page fields and interaction across input devices. |
| Distance filter | The separate distance checkbox uses cached public village positions and the active village on the current page. The offline checks verify that the checkbox and radius work with a selected continent and make no extra requests. | Verify active village context, local ordering, radius boundaries and older map caches. |
| Local data and session | Public snapshots, map memberships, compact public village coordinates by owner and settings stay local. The script does not read or write cookie APIs. Same-origin requests use the existing session. | Confirm cookie restrictions and local storage with reviewers. |
| Gameplay and Premium | Informational ranking and map reads. No Premium dependency intended, gameplay automation, account reactions or security-control interactions. | Security and performance review remain pending. |
| Guidelines and authorization | [Beta rules](guidelines-notes.md) were observed on 3 December 2026. | Verify current rules, permissions and relevant market exceptions. |
| Live compatibility | Synthetic evidence only for this candidate. | Record authorized tests of the exact file, including performance, Today around midnight, restore, cancellation and exports. |
| Submission and approval | No licence accepted, submission sent or approval recorded. | Author reviews the licence and submits manually through Beta zz1. Await official hosting and a decision for each applicable market or world. |

Record the reviewer reference, approved version and hash, decision date, scope and conditions before any promotion. Each source revision requires new evidence and the applicable review. Keep private pages, credentials, session links and correspondence out of the packet.

See the [candidate notes](../../script-library-review.md) and [approval workflow](../../approval-workflow.md). Historical source references include the [official FAQ](https://support.innogames.com/kb/TribalWars/en_DK/6023) and [English International rules](https://www.tribalwars.net/en-dk/page/rules).
