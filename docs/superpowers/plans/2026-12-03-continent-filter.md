# Continent filter implementation plan

> **For agentic workers:** Use subagent-driven development and independent final review.

**Goal:** Filter players by village presence on a populated continent, combined with tribe/search.

**Architecture:** Shared map parser/reader and independent public membership cache feed the player panel filter. Explicit requests use existing panel job exclusion and start pacing. Existing ranking snapshots and Tribes remain unchanged.

**Tech stack:** Existing Node/jsdom/fake-indexeddb tests, built-in browser fetch/IndexedDB, readable generated editions.

**Spec:** ../specs/2026-12-03-continent-filter-design.md

- [x] Add failing parser/reader/cache tests, then implement the independent continent service.
- [x] Add failing UI tests, then implement dropdown, membership restoration/loading, intersection, hidden tribe view and request lifecycle.
- [x] Include the module in both builds, bump to 0.10.4 and update maintenance/review documentation.
- [x] Verify parser boundary orientation, malformed/failed responses, cached reopening, no opening network, cancellation/late hydration, global ranks/% and unchanged tribe view. Obtain independent review.

Publish procedure: push the existing task PR, monitor final-head tests and validated release publication, then advance acceptance without force and monitor checks. Leave live unchanged.

Review clean: independent reviewer passed 20 continent checks and both-edition freshness/syntax. Parent passed 27 build/Library/continent checks. Data and panel agents verified missing-feature failures before implementation. Ruling: preserve All as the launch default without adding a persisted setting; provide the separate metadata action so old ranking caches need no full reload.
