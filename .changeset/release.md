---
'@plitzi/cli': patch
---

## Builder

- **A space's plugins are drawn in Preview**: the builder is drawn by a page of its host, whose SDK keeps a registry of
  that page's elements; shared by name, it reached the canvas, and in Preview every element of the space's own plugins
  — Meridian's globe, Kinetic's sunrise — drew nothing. The builder keeps it out: the canvas reads its own contexts.

## Elements

- **An element nothing draws says so**: one whose type no component and no plugin of the page registers drew nothing on
  a live page and said nothing; it now says in the console which element it is, of which type, and how to fix it — once
  per type. A plugin whose server answers an error, whose module names no `type`, or that declares no element of the
  type asked, says that too, naming the plugin.
