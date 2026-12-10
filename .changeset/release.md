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
  the system's reduced motion. An edit of the person's meanwhile ends the play, the rest of the change put on their
  edit rather than over it.
- **Follow a collaborator from the header**: pressed, their avatar opens the page they have open, brings their cursor —
  or, with none on the canvas, what they selected — into view, and keeps the canvas with them as they work: scrolled to
  what their cursor goes to, and onto the pages they open (an agent's change on another page is played there). Their
  avatar says "Following" in the header, the others set back; a bar over the canvas says whom it follows and stops it, as the avatar pressed again or Escape do; its
  "Onto other pages" switch keeps the canvas on the page open instead, for an agent that works on several. Nobody
  followed, nothing moves the canvas but the person. A collaborator editing what is not a page is said so instead.
  An agent that joins is followed at once, unless someone is followed already — "Follow it when it joins", in the
  Agent panel, turns that off. One that leaves and comes back is joining again.
- **The preview plays the arrivals that wait to be seen**: an element added to the canvas after the preview started —
  any of them, the canvas being drawn anew — was taken for something else (it is of the frame's window, never an
  `instanceof` the editor's `Element`), never watched, and stayed at its start, invisible.
- **The Agent panel says where to sign in**: each agent's sign-in is its steps — the command in a terminal, or the
  session to start and what to type inside it (Claude Code's `/mcp`), then the space chosen in the browser — instead
  of a lone command whose place was in a note.

## Authoring

- **`nameSpace(schema, name)` names a space's document as the space it now is**: its `definition.name`, its
  `settings.siteName` (what a tab and a shared link call the site) and each page's JSON-LD that named the site — so a
  space made from the blank one, or from a template, no longer calls itself "New space" or the template's name. JSON-LD
  about something else and the pages' own words are left as they were.
- **A binding whose source names an element that publishes none is refused** (`MISMATCHED_BINDING_SOURCE`): a list's
  section named in the list's place (`list_values` for `values-list`) resolved to nothing and rendered its rows empty,
  said by no check. Only a head some catalogued type publishes under is read so, so a plugin's own source is left alone.
  Every door says it — authoring, the MCP, the builder's Space check and the publish gate.
- **`spaceIssues(documents, { pluginTypes, stylesheets })`**: a space's errors, warnings and shorter ways as every surface
  lists them — the builder's Space check, the publish gate, `plitzi://issues` — each with its element, whether it fixes
  itself and what to write instead (`SpaceIssue`, `SpaceSuggestion`). Suggestions are read only off a document with no
  error.
- **`repeated-on-pages` no longer takes shapes for one block**: copies that say nothing — no words, address, picture or
  value read — and differ only in their classes are drawings alike in form (four faces, four jars), not a block
  styled per page.

## MCP

- **`apply` saves the style before the document**, so a builder shown the change as it arrives draws each new element
  with the classes it already has. `SPACE_UPDATED` says who made it (`by.instanceId`), for the builder to play an agent's
  change; a server that does not say is shown the change at once, as before.
- **`apply` says the warnings about the space itself that a batch brings** — a class whose tablet rule phones never
  get, a token, a colour, a font: they name no element, and were dropped, so an agent never heard what the builder's
  Space check then showed. One the space already had is not the batch's, and is not said.
- **A token a batch declares is known to the rest of the batch**: a theme and the classes that wear it, written
  together, no longer warn `Unknown style variable` for each.
- **Style ops take `compact`** — tablet and mobile at once, as authoring does — in a class, a global or id style and
  every part inside them (states, variants, pseudo-elements, ancestors, conditions, slots); a `tablet` or `mobile` rule
  of their own is laid over it. Each breakpoint is a range laid over the desktop alone, so a `tablet` rule never
  reaches a phone: `tablet-rule-skips-mobile` said to write it under `compact`, which the MCP did not take until now.
  It is expanded before the batch is read, so what is stored is the three breakpoints the style has.
- **A binding to a source of the space's own elements, or the batch's, is no longer warned "not seen"**: said of every
  new binding, right or wrong, it taught an agent to skip it; a wrong one is refused, with its reason.
- **`plitzi://issues/{env}` reads the Space check whole**: errors, warnings and suggestions of the space as the builder
  lists them. A batch's answer says only what it brought; an agent joining a space reads what it already has here.
- **`plitzi://schema/{env}/components` opens over the wire**: read by the resolver but never registered, it answered
  "not found" to every client the guide sent to it.
- **A component's root is patched like any element** (`patchElement`, `pageRef` the component): its classes and its
  tag, never a new name. A page's root is still the page's, written by `upsertPage`.
- The guide says to build a page a section per batch, and to read `plitzi://issues` on joining a space.
