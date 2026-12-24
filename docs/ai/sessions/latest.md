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
in the demo, hard line breaks on the legal pages, a 24-hour state timeline on Groups and Status (with status changes
marked on the metric charts), finger-sized inline links. The pods toggle was checked in a browser with sample replicas.
Screen sizes from 320x568 to 5120x1440 checked; fixed bars scroll away in short landscape and type scales up on 4K.
Not done: nothing pushed, merged, released or deployed.
Not tested: a real phone, real Safari (WebKit engine on Linux only; it upgrades http://localhost to https because of
`upgrade-insecure-requests`, so a local preview stays blank in Safari itself).

## Next step

Look at the app on localhost, then decide about a release.

## Open questions

Should CI deploy the evaluator?
