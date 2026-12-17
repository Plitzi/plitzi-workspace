---
'@plitzi/cli': patch
---

## Elements

- **A link to a section with no page of its own lands on that section of the page it is on**: `{ hash: 'plans' }`
  without an `href` (or with the `#` a link is declared with) was addressed `/##plans`, which names no element, and
  scrolled nothing. It is `#plans` now, scrolled as the link says. A section typed with its `#` is the section.
