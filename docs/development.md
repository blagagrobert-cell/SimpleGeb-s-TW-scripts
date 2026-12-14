# Maintaining the two editions

Both delivered scripts are generated, readable standalone files. They need no module loader or external runtime dependency. Their existing URLs, CommonJS test exports and development launcher/update protocols remain stable.

## Source boundaries

`src/shared/` contains the parser, resource ranking and comparison, request handling, cache, Today parsing/loading and panel code. Keep data algorithms independent of development publishing features. The focused panel source shares both editions' interface and uses edition hooks for development-only behavior.

`src/shared/continents.js` handles the same-origin public village export, strict continent membership parsing and a separate per-world metadata cache. The panel combines that membership with existing player filters. Continent reads participate in panel pacing/cancellation and never change ranking totals or the ranking cache schema.

The bounded reader in `src/shared/continents.js` serves the village export, player points and the four opponents defeated files. `src/shared/points.js` and `src/shared/defeated.js` parse public scores by player ID. A load reads the score files in sequence through the shared pacing and cancellation controls. Only observed values participate in player snapshot changes. The total comes from its own file. Neither scores nor distance change tribe aggregation.

The map cache also stores public village positions packed as x × 1000 + y for each owner. Distance filtering takes the minimum Euclidean distance from the active village and ranks a separate copy of the filtered records. Legacy caches remain usable for continents. Distance requires a new map load if the saved map has no positions.

The column controls in `src/shared/columns.js` keep sorting and filters separate for each view. Apply those filters and the stable comparator in `src/shared/sort.js` after calculating ranks and before paginating. Missing values sort last in both directions. Column actions must leave the saved snapshots and the active world load alone.

The panel's responsive rules live in `src/shared/layout.js` and are scoped to `#sg-combined-records`. The Today table and filter rows respond to their available width, independent of the surrounding game layout. The ranking table scrolls inside its own wrapper. Keep search, filters and disclosures mounted while changing pages.

`src/shared/details.js` supplies the text-only record date tooltip and mirrors the game's own points label. These controls do not request data or modify snapshots.

`src/development/` contains the external bootstrap and panel updater. The Library entry does not include them. `src/editions/` explicitly selects each edition's modules and settings; changing edition behavior belongs there rather than in source-text replacements.

Both profiles offer trial intervals of 300/100/50/25 ms and caps of 64/32/18/6/3, defaulting to 50 ms/32 requests. The Library profile keeps separate preferences, no opening requests, no external updater and the persistent hourly world-collection guard. These request settings are proposed for review, not official approved limits. Each job enforces its selected global start spacing and body-inclusive request cap. Internal reader defaults and saved settings retain their existing semantics; development still performs its automatic opening Today read.

`package.json` supplies the release version. Both edition outputs must carry that same version. The cache and preference schemas do not change just because source files move.

## Build and verification

1. Edit the appropriate source module or edition configuration.
2. Run `npm run build` to generate both outputs.
3. Run `npm run check` to verify deterministic output freshness and JavaScript syntax.
4. Run the tests relevant to the behavior touched; CI runs the full existing suite.
5. Commit source, generated outputs and relevant documentation together.

`npm run build:library` and `npm run check:library` remain Library-only convenience commands. Actual-output tests cover isolation, local-only opening, request bounds and complete rankings. Build-contract checks cover both editions; existing launcher/update tests protect saved development entries and handoff behavior.

Do not edit generated scripts directly, minify submitted source or add runtime imports. Keep the recommended immutable quickbar bootstrap URL unchanged during routine releases. This restructuring does not reduce required page reads or change the request pace; it makes the build and maintenance boundaries explicit.

## Approval channels

Publish validated development output through the existing release workflow. Update `acceptance` with the candidate, then freeze exact bytes and evidence before submission. `live` receives only exact approved artifacts under the [approval workflow](approval-workflow.md); a successful build never promotes it automatically.
