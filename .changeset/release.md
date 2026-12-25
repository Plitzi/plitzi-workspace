---
'@plitzi/cli': patch
---

## Builder

- **The panels on the left are in two places, by where they open.** Above, what opens beside the page: Elements, Layers
  and Pages; Assets, Variables and CSS; State and Usages. At the foot, what takes the canvas's place: Map, Sketches and
  Tests; Server, Handover and Settings. Both stay in sight on a small laptop's window.
- A role that may not use a group of panels no longer sees the ones around it run together, with no line between them.
- **A credential of your own values can be saved again** (API, CMS or secret): the empty row that adds a value was
  required by the browser, which refused the whole form. Each value is now kept as it is typed, unseen until you show it,
  and two of one name, or one with no name, are refused saying which.
- A connector whose save is refused, and a variable whose name is taken, keep their form with all that was typed.
- **A class takes a variable of its own again**: the inspector's Variables had lost the button that adds one.
- Credentials that could not be read say so, instead of "No credentials yet".
- **A sketch goes on being saved after the network drops for a moment**: one write cut stopped every one after it until
  the builder was loaded again. What could not be read is read again as the browser is back online.
- Following someone who uploads files opens Assets at its files; it opened nothing.
- The canvas is sized with its room in one step as a panel opens or the window changes, and no longer reports a
  `ResizeObserver loop` error each time.

## SDK

- **A form sent while its page is still loading keeps what was typed.** Typed before the page was ready and sent as it
  became so, a sign-in answered "This field is required" over two filled fields, or did nothing at all.
- `@plitzi/sdk-shared` is where the generic helpers live (`pick`, `isEmpty`, `debounce`, `throttle`, `snakeCase`,
  `upperFirst` and `cloneDeep` join `@plitzi/sdk-shared/helpers`), and what is read of a Markdown document
  (`@plitzi/sdk-shared/markdown`). `sdk-auth`, `sdk-interactions`, `sdk-navigation`, `sdk-plugins` and `sdk-schema` no
  longer install `@plitzi/plitzi-ui`.

## Security

- **A binding can no longer write into what every object inherits.** Its target, or an `arrayMap`'s, named `__proto__`
  was written there: in a server that draws several spaces, into the objects of them all. Such a path is now no path.
  Upgrade a server that serves spaces of people you do not know.
- `sameSecret` (`@plitzi/sdk-kernel/secrets`) is the one way a secret, a signature or a code a request brings is compared
  with the one kept: in constant time, whatever their lengths. Each reader had written its own.
