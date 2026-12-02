# World preferences, recovery and hover details

Preserve the selected request interval and concurrency while remembering validated per-world settings. Store only public preferences, never credentials/current-game URLs or personal Today values. Restore them before initial cache hydration; malformed or blocked storage must retain working defaults. Do not fetch rankings to restore settings.

Recover main and Today reads only from transient network errors, local request timeouts and HTTP 429/502/503/504. Permit at most three attempts with bounded backoff and respected Retry-After. Every actual attempt must retain the existing global pacing and body slots. Authentication, CAPTCHA, redirect and parser failures stay fatal. Retry exhaustion/cancellation still aborts and drains work; only a fully traversed validated ranking may replace/cache complete data.

Inspect hover implementation without browser login. Current important help relies on native title attributes; do not claim a browser-specific root cause without live evidence. Provide compact clickable, keyboard-accessible record/snapshot details rather than making information depend on hover. Preserve existing Today comparison disclosure and avoid the previously removed loading diagnostics.

Implementation is decomposed into settings, loaders and detail-rendering regions. Parent integrates v0.9.6 docs, obtains independent review after implementation, runs narrow affected checks and monitors final-head validation plus immutable release publication. Preserve saved quickbar URLs and both update protocols. Do not merge.
