# Explicit edition builds

Approved direction: replace exact-text removal of development features with shared source modules and explicit development/Library build entries, preserving existing behavior.

The build owns edition composition. Shared ranking parsing, request scheduling, cache, comparison and panel code are maintained once. Development-only launcher and update code is selected explicitly; it is absent from the Library output. Edition settings retain the existing request defaults, hard bounds, namespaces and opening-Today behavior. Readable standalone files remain at their existing paths and retain CommonJS exports for tests. The saved immutable quickbar bootstrap and update handoff protocols remain compatible.

Use a small built-in Node assembly tool without runtime dependencies or minification. Deterministic output and freshness checks cover both editions. Keep existing behavioral tests against the generated outputs, including Library no-opening-request and hard-limit checks. Extract coherent modules without rewriting request, cache or ranking algorithms. Defer a broader panel rewrite and additional features.

No change to live approval status, request pace, cache format, record semantics, user interface or approval submission. acceptance receives the rebuilt candidate after validation; live stays empty pending approval.
