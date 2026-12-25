---
summary: UI round on branch ui-rounds (draggable landing chart, phone layouts, motion); released as v0.8.0; the production deploy waits for the owner's approval.
updated: 2026-12-24
---

# Session handoff

## Goal

Make every screen of the viewer look and move like a finished product on phone and desktop, keeping its identity.

## State

Done on `ui-rounds` (released in v0.8.0): draggable shared-clock chart on the landing page, top-to-bottom dependency
graph where it does not fit sideways, phone layout of the metrics screen, compact control sizes keyed to the pointer
instead of the width, motion for things that open or change, "projects" wording renamed to "groups", read-only key page
in the demo, hard line breaks on the legal pages, a 24-hour state timeline on Groups and Status (with status changes
marked on the metric charts), finger-sized inline links. The pods toggle was checked in a browser with sample replicas.
Screen sizes from 320x568 to 5120x1440 checked; fixed bars scroll away in short landscape and type scales up on 4K.
Not done: the production deploy was not approved.
Not tested: a real phone or real Safari (WebKit engine on Linux only).

## Next step

Approve the production deploy of v0.8.0 in GitHub Actions when ready.

## Open questions

Should CI deploy the evaluator?
