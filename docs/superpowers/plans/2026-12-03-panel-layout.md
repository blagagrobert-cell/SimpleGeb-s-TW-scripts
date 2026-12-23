# Grouped panel layout implementation plan

> **For agentic workers:** Use subagent-driven development and independent final review.

**Goal:** Organize the panel into header, collapsed settings, Today, filters and pagination/table without behaviour changes.

**Architecture:** Reparent stable controls into named groups and keep Today/filter/disclosure DOM stable through output table renders. Existing handlers, job exclusion, calculations and caches remain shared by both editions.

**Tech stack:** Existing JavaScript standalone build, jsdom/node tests, offline layout preview if a local renderer is available.

**Spec:** ../specs/2026-12-03-panel-layout-design.md

- [x] Add layout assertions for grouping/order, collapsed settings, busy-only Cancel, visible metadata errors and focus/disclosure retention.
- [x] Restructure panel DOM/styles and development heading spacing; adapt tests tied to the approved old ordering while retaining behaviour assertions.
- [x] Regenerate v0.10.5 editions and update documentation.
- [x] Run affected UI/lifecycle/settings/update/continent checks, independent review and offline visual inspection where available.

Release procedure: push existing task PR, monitor final-head tests/publication, advance acceptance and monitor its checks. Leave live unchanged.

Execution: initial affected suite 75 passed; independent review 46 passed with no findings. Follow-ups clear stale native help on the stable self button and normalize spacing per the user's clarification. Parent final layout/update/continent/Library checks 30 passed; scoped independent follow-up review is clean. Offline sanitized 1100px and 520px previews verify normal and open-disclosure spacing with long names. No live game session was accessed.
