# Publishing this script

- The automatic quickbar entry loads `codex/combined-records` through jsDelivr. That same-file bootstrap resolves `refs/heads/release/combined-records` through GitHub's public API and loads immutable commit code. Keep both branches available; deleting or renaming them breaks saved entries.
- Preserve the automatic launcher URL during routine updates. Do not replace it with a commit pin. Keep the optional fixed-version launcher separate.
- The script remains a Script Library review candidate. Keep the readable standalone script and its current-world context handling.
- After changes, run only relevant local checks, push to the existing task PR and monitor checks on the final head. Do not merge without authorization.
- The push-only `publish-release` job runs after validation. It verifies immutable jsDelivr bytes against checkout before advancing the public release ref using non-forced updates, then checks the pointer. Check this job on the final head. Never advance the release ref to unvalidated code or force it backward.
- Keep the bootstrap's moving-URL detection and injected-element state protocol compatible across releases: an older cached bootstrap must still load a newer immutable runtime safely. Pinned launches, pasted code and CommonJS imports remain standalone.
- Keep the panel-update handoff protocol compatible too. Explicit Update may replace only an idle panel; preserve it on failure and reject late cancelled scripts. Never interrupt ranking or Today jobs to update code.
- jsDelivr branch purging is not reliable. During initial bootstrap migration, the old pre-bootstrap branch cache can persist up to 12 hours. Report frontdoor readiness separately from immutable-release publication. After migration, a cached bootstrap need not be byte-identical to current runtime code if it correctly routes the published release. Do not silently run bundled stale code when release lookup fails.
- A browser page with an already-open panel retains its loaded code. Tell users to Close/relaunch or reload the game when adopting an update; do not hot-replace an active collection.
