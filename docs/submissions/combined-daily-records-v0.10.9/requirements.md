# Review evidence for v0.10.9

The source commit and SHA-256 in `candidate.json` identify the Library file. `validation.json` records each offline case, result and limitation. `validation-log.txt` includes the artifact tests. The table separates observed behavior from pending decisions.

| Area | Evidence | Pending review |
| --- | --- | --- |
| Source and configuration | Readable standalone file with in-panel settings. No updater, bootstrap or third-party requests in this edition. | Confirm live layout and configuration on intended worlds. |
| Explicit reads | Opening restores cached data locally. Load or Refresh starts collection. Refresh today starts personal reads. | Confirm the one-action-per-click interpretation for batches, retries and personal reads. |
| Hourly world limit | Rankings, their two map exports and independent continent refresh use the same persistent allowance. Offline checks cover competing tabs, reloads, cancellation, storage failure and the hourly boundary. | Confirm treatment of personal Today reads and one collection containing both exports. |
| Request volume | Default spacing is 50 ms with up to 32 simultaneous requests. Settings allow 300/100/50/25 ms and caps of 64/32/18/6/3. Page, probe and retry bounds appear in the [submission text](submission-message.md). | Ask reviewers to accept or revise the spacing, concurrency, retry policy and total volume. |
| Ranking integrity | The validator exercises 402 synthetic pages and separately tests invalid pagination, numeric rank gaps, unexpected notices and an early empty page despite later records. | Check representative real navigation layouts and language variants. |
| Player points | One same-origin player export supplies all matching player IDs within the world load. Offline checks cover zero versus missing values, local restore, column order and unchanged resource totals. | Verify availability and freshness of map exports on intended worlds. |
| Local data and session | Public snapshots and settings stay local. The script does not read or write cookie APIs. Same-origin requests use the existing session. | Confirm cookie restrictions and local storage with reviewers. |
| Gameplay and Premium | Informational ranking and map reads. No Premium dependency intended, gameplay automation, account reactions or security-control interactions. | Security and performance review remain pending. |
| Guidelines and authorization | [Beta rules](guidelines-notes.md) were observed on 3 December 2026. | Verify current rules, permissions and relevant market exceptions. |
| Live compatibility | Synthetic evidence only for this candidate. | Record authorized tests of the exact file, including performance, Today around midnight, restore, cancellation and exports. |
| Submission and approval | No licence accepted, submission sent or approval recorded. | Author reviews the licence and submits manually through Beta zz1. Await official hosting and a decision for each applicable market or world. |

Record the reviewer reference, approved version and hash, decision date, scope and conditions before any promotion. Each source revision requires new evidence and the applicable review. Keep private pages, credentials, session links and correspondence out of the packet.

See the [candidate notes](../../script-library-review.md) and [approval workflow](../../approval-workflow.md). Historical source references include the [official FAQ](https://support.innogames.com/kb/TribalWars/en_DK/6023) and [English International rules](https://www.tribalwars.net/en-dk/page/rules).
