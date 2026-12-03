# Combined daily records — v0.10.8

**Status: prepared candidate; final in-game requirements pending.**

Author: Simple Geb. Repository: [SimpleGeb-s-TW-scripts](https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts).

In the ZIP, **`combined-records.js` is the file to upload or paste as the script source**. It is the exact readable standalone `scripts/library/combined-records.js` identified by the accompanying `candidate.json` source commit and SHA-256. Verify those bytes before submission. A source change creates a new candidate/hash. Do not submit a moving development launcher.

Use [submission-message.md](submission-message.md) for initial reviewer contact, [requirements.md](requirements.md) for the evidence matrix, and [guidelines-notes.md](guidelines-notes.md) for in-game rules observed on 2026-12-03. The generated validation report, test log and screenshots provide technical evidence; consult actual results. Offline checks and local-harness screenshots do not prove live-game compatibility.

The in-game guidelines have been read. The final frozen hourly guard and Library artifact passed the accompanying seven-case offline validation, including a 402-page synthetic world collection. Exact-artifact live testing, reviewer interpretation of batched/personal reads and authenticated requests, request-volume acceptance and market-specific acceptance remain pending. Earlier user testing concerned development. The configurable request profile defaults to 50 ms/32 requests, with intervals 300/100/50/25 ms and caps 64/32/18/6/3. These are submitted for review, not official approved limits. Live browser verification was stopped twice by the computer-use tool's inability to verify the current URL; no live runtime pass is claimed.

To assemble the ZIP locally from the committed freeze and evidence, run `python3 tools/prepare-submission.py` at the repository root. `node tools/validate-submission.cjs --artifact artifacts/submissions/combined-daily-records-v0.10.8/combined-records.js` revalidates the staged exact file after `python3 tools/prepare-submission.py --stage`. Do not edit the staged script. Screenshots are explicitly labelled offline synthetic examples.

The author must review and accept the submission license before manual Beta zz1 submission. No license was accepted and no submission sent while preparing this package. Record testing permission, reviewer reference, decision and market/world conditions before promotion under [the approval workflow](../../approval-workflow.md). Continue checking current in-game and market rules when submitting or updating.

This v0.10.8 packet supersedes v0.10.7 for submission and restores the owner-requested configurable request profile. No prior approval is claimed. No new screenshots are included; historical v0.10.7 previews do not show this profile.
