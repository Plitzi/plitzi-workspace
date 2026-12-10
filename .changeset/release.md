---
'@plitzi/cli': patch
---

A space made from the blank one or from a template can carry its own name wherever it names itself.

## Authoring

- **`nameSpace(schema, name)` names a space's document as the space it now is**: its `definition.name`, its
  `settings.siteName` (what a tab and a shared link call the site) and each page's JSON-LD that named the site — so a
  space made from the blank one, or from a template, no longer calls itself "New space" or the template's name. JSON-LD
  about something else and the pages' own words are left as they were.
