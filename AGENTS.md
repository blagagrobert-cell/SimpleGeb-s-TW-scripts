# Publishing this script

- The automatic quickbar launcher follows `codex/combined-records` through jsDelivr. Keep this distribution branch available; deleting or renaming it breaks saved quickbar entries.
- Preserve the automatic launcher URL during routine updates. Do not replace it with a commit pin. Keep the optional fixed-version launcher separate.
- The script remains a Script Library review candidate. Keep the readable standalone script and its current-world context handling.
- After changes, run only relevant local checks, push to the existing task PR and monitor checks on the final head. Do not merge without authorization.
- The push-only `refresh-cdn` job runs after validation, purges the moving channel and compares its served bytes with the checked-out script. Check this job when publishing updates.
- A browser page with an already-open panel retains its loaded code. Tell users to Close/relaunch or reload the game when adopting an update; do not hot-replace an active collection.
