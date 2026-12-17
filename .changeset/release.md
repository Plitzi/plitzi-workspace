---
'@plitzi/cli': patch
---

## Elements

- **A link to a section with no page of its own lands on that section of the page it is on**: `{ hash: 'plans' }`
  without an `href` (or with the `#` a link is declared with) was addressed `/##plans`, which names no element, and
  scrolled nothing. It is `#plans` now, scrolled as the link says. A section typed with its `#` is the section.

## MCP

- **An agent asked to work on another space knows what to say**: `plitzi_spaces` names the space the connection is on,
  the person's other spaces and the steps to move it — only the person can, reconnecting and choosing it on the consent
  screen; the instructions send an agent there, on a connection with no space too. A deployment lists the spaces with
  the optional `authoring.spaces(grant)`.
