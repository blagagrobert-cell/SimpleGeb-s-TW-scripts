# Verified source totals correction

Reported 2026-12-02: v0.3.1 still displays unknown page totals. Current UI hides why discovery stopped. The saved first-page snapshots cannot establish the exact later live response.

## Reproduced defects
Localized ranks such as 1.601 are valid integers but the rank parser accepts plain digits only. Empty source tables retaining a mechanically generated next link currently become unknown instead of an occupancy boundary. A short final page retaining the fixed native next stride likewise conflicts with the row-count gap assumption.

## Correction
Parse source ranks with the existing localized integer parser, retaining unknown for invalid rank text. Carry each category's first-page stride through parsing. An ordinary full-page gap remains fatal; a short/empty page may retain a next link exactly one established stride ahead. Discovery uses valid nonempty ordinal pages and validated empty category tables as lower/upper occupancy bounds, verifying the last occupied and first empty boundary. Collection stops on a validated empty page instead of following endless mechanically generated links. Keep login, category, request and malformed-row errors fatal.

Unknown totals must include a safe reason code and source offset. No guessed count, all-world player count, private state or HTML is included.

## Validation and delivery
- [x] Failing regressions for localized ranks and always-next full/short terminal behavior.
- [x] Implement, independently review, run focused checks and retain genuine gap failure coverage.
- [x] Update README, launcher pin and metadata to0.3.2; push personal PR and monitor head CI.

Live acceptance remains unverified until the user reruns; do not claim the screenshot proves either exact cause.
