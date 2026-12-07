---
'@plitzi/cli': patch
---

Authoring no longer suggests a picture's `sizes`.

## Authoring

- **`image-sizes-default` is gone.** It asked every picture drawn at a fixed width to say `sizes`, which only matters
  where the page server resizes pictures (`images` in its configuration) — a server authoring cannot see, so every
  space served without it was told to write what changes nothing: twenty such suggestions in one showcase. The other
  three picture suggestions (`first-image-not-prioritized`, `images-not-lazy`, `image-without-size`) stay; the skill
  says to ask a picture's host for the size it is drawn at instead.
