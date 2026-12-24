---
summary: UI round on branch ui-rounds (draggable landing chart, phone layouts, motion); committed locally, not pushed or released, waiting for a look on localhost.
updated: 2026-12-24
---

# Session handoff

## Goal

Make every screen of the viewer look and move like a finished product on phone and desktop, keeping its identity.

## State

Done on `ui-rounds` (local commits only): draggable shared-clock chart on the landing page, top-to-bottom dependency
graph where it does not fit sideways, phone layout of the metrics screen, compact control sizes keyed to the pointer
instead of the width, motion for things that open or change, "projects" wording renamed to "groups", read-only key page
in the demo, hard line breaks on the legal pages.
Screen sizes from 320x568 to 5120x1440 checked; fixed bars scroll away in short landscape and type scales up on 4K.
Not done: nothing pushed, merged, released or deployed.
Still open from October: the pods toggle on the metrics page was never checked in a browser.

## Next step

Look at the app on localhost, then decide about a release.

## Open questions

Should CI deploy the evaluator?
