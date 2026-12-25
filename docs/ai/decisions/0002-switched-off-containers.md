---
summary: A silent container under a rule for every container counts as switched off while its siblings report; name the containers that must never go missing.
updated: 2026-12-25
status: accepted
---

# 0002 A silent container under a wildcard rule is switched off, not broken

## Context

A rule without a `sub_resource` discovers containers from the samples, so it also remembered ones that were stopped on purpose or moved away, and held them at critical/no_data for ever. Two healthy applications showed Critical that way.

## Decision

For such a rule, a silent `container:` key counts as ok while at least one other key of the same rule reported in the window. A rule that names its container, the host-level series, and a rule that hears nothing at all still go to critical/no_data. The status page ignores disabled rules, whose last result the evaluator never updates.

## Alternatives rejected

- Infer "stopped on purpose" from exit codes or restart policy: a deliberately stopped container can exit with 137, and a removed one reports nothing at all.
- Delete the status row in the evaluator: a committed critical to ok transition is what closes the 24-hour timeline.

## Consequences

A wildcard rule hides one dead container as long as a sibling reports, so anything that must never go missing needs its own rule. Before stopping such a container on purpose, disable its rule. Deleting status rows by hand leaves the timeline red, because it replays the rule's old transitions.
