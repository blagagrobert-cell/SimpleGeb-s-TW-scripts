# Explicit edition builds implementation plan

> **For agentic workers:** Use subagent-driven development for implementation and independent review.

**Goal:** Replace exact-string Library transformations with explicit readable builds without behavior changes.

**Architecture:** Built-in Node assembles shared source modules plus edition configuration and development-only entry/update modules. Both existing output paths stay stable and remain standalone.

**Tech stack:** JavaScript, Node, existing node:test/jsdom tests; no new dependencies.

**Spec:** ../specs/2026-12-03-explicit-edition-builds-design.md

## Tasks

- [x] Add failing build-contract tests covering both generated editions, deterministic output, explicit module composition and source freshness. Preserve actual-output Library security tests.
- [x] Extract source modules and explicit edition profiles; replace the text-removal generator with deterministic assembly. Preserve launcher protocols, request/Today controls and exports.
- [x] Regenerate v0.10.3 outputs, update build commands and maintenance/approval documentation.
- [x] Run scoped build, launcher, settings, Library and ranking checks, then independent review. Resolve findings before publishing.

Release procedure: push to the existing task PR, monitor final-head checks/publication, advance acceptance without force and monitor its checks. Leave live unchanged. The completion report records the final head and observed CI result.

## Review focus

Library must contain no external updater/launcher and must still enforce 300 ms/three requests with isolated preferences and no opening requests. Development must preserve the stable bootstrap and update protocols, settings defaults and automatic Today behavior. Neither edition may change complete traversal, comparison, cache serialization or rank semantics. Required CI validates both output freshness and existing behavioral tests.

## Execution record

Shared source extraction and build task: complete; independent review clean. The implementer passed 113 distinct scoped tests. Independent review passed build freshness/syntax and 32 build/Library/update/bootstrap tests. Parent passed 24 additional cache/history/comparison checks and verified eight parser/ranking/cache function bodies unchanged in both outputs. Ruling: preserve the existing dedicated task branch and publication workflow, keeping saved quickbar URLs stable; do not merge or alter live approval state.
