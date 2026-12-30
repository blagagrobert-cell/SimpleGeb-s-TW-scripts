# Requirements and evidence — v0.10.8

**Status: prepared candidate; offline validation complete; exact live execution and reviewer decisions pending.**

`candidate.json` identifies the exact source commit, Library artifact and SHA-256. Consult the generated validation report/test log for executed checks; do not infer passing results from this matrix. "Yes, offline" does not mean official acceptance or live-game proof.

| Public FAQ / in-game requirement | Confirmed? | Evidence and limit |
| --- | --- | --- |
| Meaningful description and readable source | Yes, prepared | Submission message describes function and limits; manifest identifies standalone Library bytes. |
| In-game configuration without source edits | Yes, structurally | Panel settings and isolated Library bounds; exact-artifact live operation pending. |
| No third-party runtime requests | Yes, offline design | Library excludes external bootstrap/updater and uses current-origin reads; see generated checks. |
| No automatic requests/account reactions without player action | Yes, offline design | Opening restores local data; collection/Today reads require explicit action. Verify final artifact tests. |
| World-data collection at most once hourly | Yes, offline; interpretation pending | Frozen v0.10.8 passed atomic cross-tab, reload, exact-boundary, cancellation/failure and storage-denial checks. Full rankings and independent map refresh share admission. Reviewers must confirm the interpretation, including personal reads. |
| No excessive requests | Reviewer decision pending | Configurable 50 ms/32 default; intervals 300/100/50/25 ms and caps 64/32/18/6/3 with bounded pages/retries. Profile and volume require review. |
| One action per click / batching | Interpretation pending | Full collection traverses pages; Refresh today reads up to three. Ask about both and retries. |
| No prohibited gameplay, Premium replication or bypass behavior | Yes, offline scope | Informational reads; no attacks/troop automation, rally-point send interaction, gameplay click reduction, Premium Exchange, bot bypass or alarms. Official review pending. |
| Premium dependency declaration | Prepared | No dependency intended; exact-artifact compatibility/reviewer confirmation pending. |
| Cookie restriction | Interpretation pending | No script-level cookie reads/writes; same-origin requests use the authenticated session. Ask about these requests and local storage. |
| Security/performance review | No approval | Technical evidence supplied; authorized live measurements and official review pending. |
| Full in-game guidelines read | Yes | Beta Script Library Rules observed 2026-12-03; reading does not establish full compliance. |
| Requested-market rules / exceptions | Pending | Scope and conditions must be recorded; no exception assumed. |
| Official Library hosting | Pending submission | Repository review bytes do not replace official hosting. |
| Author license acceptance | No | Author must review and accept the in-game license; no acceptance performed. |
| Submission / game-team approval | No | Package prepared; no sending or approval recorded. |
| Review of version updates | Required | Changed bytes need a new candidate/hash and applicable review. |
| Exact frozen Library live compatibility | No | Earlier user testing used development. Library worlds/languages/layouts, Today/midnight, restore, cancellation and performance evidence pending. |

## Remaining steps

1. Keep the verified exact file and manifest unchanged. Resolve reviewer interpretation of hourly access, personal reads, request volume, batching/retries and cookie/session handling.
2. Obtain any required test-environment permission. Run the exact frozen Library artifact there and record representative compatibility, collection, Today, cache, cancellation and performance results; state untested cases.
3. Check current submission and requested-market rules. The author must review and accept the license before manual Beta zz1 submission.
4. Record reviewer reference, exact hash/version, decision, market/world scope and conditions before approved-channel promotion. Revisions create a new candidate/hash.

Do not include private HTML, session URLs, credentials or private conversations. Offline identity/hash, freshness, syntax, artifact exclusions, settings, request bounds and synthetic checks can support review; only the generated report establishes what executed.

Sources: [Beta Script Library Rules](https://zz1.tribalwars.works/game.php?screen=workshop_author), observed via Settings → Community Scripts Author → Script Library Rules on 2026-12-03; [official FAQ](https://support.innogames.com/kb/TribalWars/en_DK/6023) and [English International rules](https://www.tribalwars.net/en-dk/page/rules), previously recorded in repository candidate notes. See [guidelines notes](guidelines-notes.md), [candidate notes](../../script-library-review.md) and [approval workflow](../../approval-workflow.md).
