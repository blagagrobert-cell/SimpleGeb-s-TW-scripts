# Maintaining the two editions

Both delivered scripts are generated, readable standalone files. They need no module loader or external runtime dependency. Their existing URLs, CommonJS test exports and development launcher/update protocols remain stable.

## Source boundaries

`src/shared/` contains the parser, resource ranking and comparison, request handling, cache, Today parsing/loading and panel code. Keep data algorithms independent of development publishing features. The focused panel source shares both editions' interface and uses edition hooks for development-only behavior.

`src/shared/continents.js` handles the same-origin public village export, strict continent membership parsing and a separate per-world metadata cache. The panel combines that membership with existing player filters. Continent reads participate in panel pacing/cancellation and never change ranking totals or the ranking cache schema.

`src/development/` contains the external bootstrap and panel updater. The Library entry does not include them. `src/editions/` explicitly selects each edition's modules and settings; changing edition behavior belongs there rather than in source-text replacements.

The development profile retains its existing 50 ms/32 first-use choices, experimental options and automatic opening Today read. The Library profile retains separate preferences, a hard minimum 300 ms spacing and maximum three concurrent ranking requests, no opening requests and no external updater. These Library bounds are proposed settings, not official approved limits. Internal reader defaults and saved settings retain their existing semantics.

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
