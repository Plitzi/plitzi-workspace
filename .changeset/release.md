---
'@plitzi/cli': patch
---

A space made from the blank one or from a template can carry its own name wherever it names itself; an agent's changes
arrive in the builder one by one, its cursor on each, instead of all at once.

## Builder

- **An agent's change is played on the canvas as it arrives**: each element it added or changed on the page open comes
  in the order the page draws it — a parent before its children — and its cursor goes to each, so the person watches
  the page being built instead of finding it done. Only how it is shown: the document it ends in is the one the agent
  saved. "Watch it build", in the Agent panel, turns it off (the change then arrives at once, as before), and so does
  the system's reduced motion. An edit of the person's meanwhile ends the play, the rest of the change put on their edit
  rather than over it.

## Authoring

- **`nameSpace(schema, name)` names a space's document as the space it now is**: its `definition.name`, its
  `settings.siteName` (what a tab and a shared link call the site) and each page's JSON-LD that named the site — so a
  space made from the blank one, or from a template, no longer calls itself "New space" or the template's name. JSON-LD
  about something else and the pages' own words are left as they were.

## MCP

- **`apply` saves the style before the document**, so a builder shown the change as it arrives draws each new element
  with the classes it already has. `SPACE_UPDATED` says who made it (`by.instanceId`), for the builder to play an agent's
  change; a server that does not say is shown the change at once, as before.
