# Personal repository migration

The project home is https://github.com/blagagrobert-cell/SimpleGeb-s-TW-scripts.

Both development and codex/combined-records were copied with their complete history from the organization repository to an empty destination. No existing refs were overwritten. The default branch remains development; ongoing review uses personal-repository PR #1. The original organization copy is preserved and its PR is superseded.

The local origin and upstream branches now point to the personal repository. c4ci-origin is retained only as a historical remote. Future work belongs in the personal repository.

The user explicitly requested public visibility. The hosted quickbar source uses jsDelivr and is pinned to 2b110b75df352254ac9774af1aac17d9019f92e3, which contains script v0.3.1. Anonymous retrieval from the personal URL was verified byte-for-byte against the script file. This proves hosting availability, not live CSP permission or Script Library approval.

The launcher uses a normal external script element and contains no eval. Two VM tests verify its behavior with string code generation disabled. The pagination hotfix retains fatal collection validation while letting optional count probes fall back to unknown totals. The exact original live failure still needs a user retry.
