# Local search and own-tribe presentation filter

User request: native-style Search input and Go beside the self/tribe jump, plus Show just tribe members in the individual view.

Search is a case-insensitive substring on player name or tribe tag in Individual players, and tribe tag in Per tribe. Applied queries and unapplied drafts are separate per view. Drafts survive preview/refresh re-renders; Go or Enter applies and resets page1. Clear removes the search only. The own-tribe checkbox is visible only in the player view, matches the viewer's current ally ID against loaded record metadata, and is disabled with an explanation if no tribe is known.

Filters combine locally and never fetch ranking pages or write filtered subsets to the world cache. Global row ranks and selected-view global leader maxima remain unchanged. Output pagination and the self jump use the filtered entries; a viewer hidden by filters gets an explanatory disabled jump instead of unexpected filter clearing. Page size, view choices, drafts and filters survive progressive updates and fresh snapshot replacements. No matching entries get an explicit empty-state/count message.

## Verification
- [x] Failing tests for player/tribe matching, checkbox combination, case-insensitive queries and missing tribe.
- [x] Verify preserved global rank/percentages, filtered page counts, self hidden, empty/clear, drafts and no network/cache writes.
- [x] Independent review, scoped tests and metadata/README/launcher updates.
- [ ] Personal PR head CI is blocked by the confirmed GitHub Actions/Webhooks major outage.
