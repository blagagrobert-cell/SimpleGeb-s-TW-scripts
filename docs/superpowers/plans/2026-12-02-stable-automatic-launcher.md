# Stable automatic quickbar

## Requested outcome and cause

Keep the user's existing automatic quickbar snippet unchanged while making future launches resolve the newest validated release. The saved URL is the existing encoded jsDelivr distribution-branch URL. jsDelivr can retain branch bytes for 12 hours and does not reliably purge branch URLs; a timestamp does not solve this. The immutable source URL already returns byte-identical release code.

## Design

Keep the readable standalone script at the same path. Add a hosted-entry bootstrap before runtime initialization, activated only when the current script element has the exact moving URL. It resolves the fixed public GitHub ref `refs/heads/release/combined-records`, validates its identity/type/40-character commit SHA, and constructs the immutable same-host script URL locally. It uses no eval, credentials, account context or API token. Unique metadata queries and no-store requests avoid reusing a previous response. Immutable pins, pasted code and CommonJS imports retain standalone behavior.

An existing panel is scrolled into view without lookup or replacement. In-flight launches deduplicate. Fetch/body/script timeouts clean up, errors are visible, and failed lookups never execute the bundled old runtime. An injected-element state token prevents late timed-out scripts executing after cancellation/retry. Preserve this small bootstrap protocol across future runtime releases.

A push-only publication job after tests verifies immutable CDN bytes against checkout, then advances the public release ref using a non-forced update. Obsolete runs skip; fast-forward checks prevent rollback. Scope token write permissions to that trusted publishing job. Verify the resulting public pointer. Replace the unsupported branch-purge gate with these immutable-source and pointer proofs.

## Migration and limits

The current already-cached old script cannot acquire new bootstrap logic immediately. It needs one normal branch-cache refresh; the saved snippet remains unchanged. Frontdoor readiness is separate from publication: an old bootstrap can correctly route a newer release even when its bundled unused runtime differs from HEAD. Check compatible routing rather than whole-frontdoor byte equality. Do not claim the existing frontdoor is ready while it still contains the pre-bootstrap code.

The public GitHub API permits CORS but has an unauthenticated per-IP rate limit; the game's CSP may still block its host. No browser/login is used, no security settings are weakened, and offline tests do not claim live CSP proof.

## Work and verification

- Bootstrap implementation and regression tests: dedicated implementation agent.
- Publication tool/workflow and mocked HTTP/ref tests: dedicated implementation agent.
- Independent design review: completed, including late-execution and frontdoor-migration risks.
- Parent integrates v0.9.4 metadata, README and publishing guidance; runs relevant checks and obtains final independent review.
- Push the existing PR, monitor final-head tests/publication, verify public release-ref JSON and immutable bytes, and report exact-frontdoor migration state. No merge.
