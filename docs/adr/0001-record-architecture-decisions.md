# 0001. Record architecture decisions

- Status: Accepted
- Date: 2026-11-28

## Context

HelpMeDev is open source. Contributors arrive without the history of why things are the way they are, and
undocumented decisions get re-litigated or silently broken.

## Decision

Significant decisions (technology choices, boundaries, cross-cutting conventions) are recorded as ADRs in
`docs/adr/`, numbered sequentially, in English, and reviewed like code.

## Consequences

- Reviewers can ask "which ADR covers this?" for structural changes.
- Changing a decision means writing a new ADR that supersedes the old one.
