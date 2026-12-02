# Player and tribe ranking views

User request: add Go to yourself and Individual player / Per tribe views to the existing complete ranking.

## Design
Default to Individual players with the existing columns. The jump button uses current game identity and the player's actual sorted array position, respecting competition ties and the selected page size. It scrolls and focuses the highlighted row, performs no requests, and is disabled with an explanation if the viewer is missing from the dataset.

Per tribe groups included player records by their listed tribe ID. Sum scavenged, resource plunder, combined resources and separate village records; count players included in those sums. Exclude unaffiliated players and display their excluded count. Players listed is not a full tribe roster count. Values are sums of members' personal daily records, potentially achieved on different dates, not a tribe's single-day record.

Tribe columns: Rank, Tribe, Combined total, Plundered record, Scavenged record, Players listed. No aggregate dates are presented as one date. Percentages compare global leaders in the selected view. Tribe totals use safe integer checks and competition ties. Membership is the tribe listed in the loaded snapshots, not a separately fetched current roster.

Switching views preserves page size and resets to page1, without requests. Page labels adapt to players or tribes. The jump button adapts to Go to your tribe and uses the actual sorted group index, with native highlighting and safe missing-identity handling.

All script buttons use the native btn class, matching the brown gradient requested by the user. Existing disabled attributes trigger native gray disabled styling. No custom theme or external stylesheet is added.

## Verification
- [x] Go to yourself tests: off-page viewer, ties, page-size changes, scrolling/focus and missing identity.
- [x] Tribe aggregation tests: sums, ties, missing tribe, included-player count and overflow.
- [x] DOM tests: view toggling, view-relative global percentages, omitted aggregate dates, local navigation and own-tribe jump.
- [x] Independent review, scoped checks, updated launcher and current-head CI.
