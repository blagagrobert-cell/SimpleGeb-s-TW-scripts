# Native clamped-pagination correction

## Confirmed evidence
The user supplied the actual saved native response for scavenging offset3200. The game clamps that request to its last page: ranks2426–2437,12 records, inferred source offset2425. The adjacent pagination table contains only previousoffset2400; there is no next page. Elsewhere in the document many action links retain the requested offset3200 with a fragment. Scanning every document anchor incorrectly treats those action links as nextoffset3200 and reproduces the reported exception exactly.

## Correction
Read pagination only from the native table immediately following the ranking table. Ignore current-request fragment actions; preserve legitimate different-offset links with fragments. A missing or form-containing navigation region on a nonempty ranking must fail as unsupported rather than silently declare completion. Keep category, identity, score, gap and request validation intact.

Recognize the clamped last page through direct verification at the inferred actual offset. For the supplied snapshot, discovery must establish98 source pages. Sanitized regression fixtures use invented identities and retain only the necessary structural evidence; raw saved account HTML stays outside the repository.

The separate generic layout failure screenshot has no response evidence yet. Add safe category/offset context to fatal layout errors so a persistent separate failure can be diagnosed. Do not retry, bypass protection or claim that separate error is resolved.

The user's browser warnings also motivate adding names to our controls and disabling autocomplete on the page-jump form; other page/extension warnings and CSP are outside this parser fix. The current external launcher has no eval.

## Verification
- [x] Reproduce the actual parser failure using a sanitized clamped fixture.
- [x] Verify parser next=null, returned offset2425 and loader total98; preserve real-gap and missing-navigation failures.
- [x] Independently review and run focused suite plus original private saved-response check.
- [x] Publish0.4.1 launcher and monitor personal PR head CI.
