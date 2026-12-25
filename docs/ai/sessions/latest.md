---
summary: UI round merged to main (PR #67) but not released; v0.8.0 is held until the staging deploy passes again.
updated: 2026-12-24
---

# Session handoff

## Goal

Make every screen of the viewer look and move like a finished product on phone and desktop, keeping its identity.

## State

Done on `ui-rounds` (merged, not released): draggable shared-clock chart on the sign-in page, top-to-bottom dependency
graph where it does not fit sideways, phone layout of the metrics screen, compact control sizes keyed to the pointer
instead of the width, motion for things that open or change, "projects" wording renamed to "groups", read-only key page
in the demo, hard line breaks on the legal pages, a 24-hour state timeline on Groups and Status (with status changes
marked on the metric charts), finger-sized inline links. The pods toggle was checked in a browser with sample replicas.
Screen sizes from 320x568 to 5120x1440 checked; fixed bars scroll away in short landscape and type scales up on 4K.
Not done: the production deploy was not approved.
Not tested: a real phone or real Safari (WebKit engine on Linux only).

## Next step

Fix the staging deploy on the server: since the database moved, its script prints "never became ready" the moment the containers start, although staging serves the new build. Then release v0.8.0 and check the production deploy script before approving it.

## Open questions

Should CI deploy the evaluator?
