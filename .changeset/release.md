---
'@plitzi/cli': patch
---

## Builder

- **A sketch's flow plays without a render loop**: the player fits the page to its stage's width, and the stage's
  scrollbar came and went with the scale — a page about as tall as the stage lost its bar, grew, brought it back, until
  React stopped it ("Maximum update depth exceeded"). The stage keeps the bar's room (`scrollbar-gutter: stable`).

- **Advanced style is locked on a branch**, as the settings are: the space's custom CSS is one of its settings, the
  draft's, which a branch never carries — the platform refused it there. A branch's classes and global and id styles mark
  the Tools panel, where the style inspector edits them, and no longer the Advanced style.

- **A layout's shade no longer dims the page it frames**: loaded with a cold cache, or hovered as it finished loading,
  the canvas stayed dimmed below the height the shell was first drawn at — the shade was a `clip-path` with a hole,
  whose mask kept that first size. It is four bands of shade around the page now (`--plitzi-mask-*`), drawn only once
  measured (`data-plitzi-mask`).

## MCP

- **A branch's change says when its lines are cut short**: `plitzi_branches` lists each change's first 12 lines
  (`lines`), and now `linesLeftOut` says how many more there are — in the Activity. The builder's branch graph ends the
  list with "…and N more, in Activity".

- **An agent looks again for what is new after Plitzi is updated**: the server's instructions and the guide
  (`plitzi://guide` § When Plitzi is updated) say to list tools and resources as a session starts, again when a tool,
  an operation or a resource the guide names is not there or the version changed (`serverInfo.version`,
  `server.version` in the primer), and to tell the person to reconnect when their client keeps an older list.
