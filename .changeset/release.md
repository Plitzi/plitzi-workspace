---
'@plitzi/cli': patch
---

## Builder

- **The space's own animations are motion too**: the canvas holds them still with the declared motion while editing,
  and the header's motion button — and the dev tools' Replay — plays them again from the start with it, as often as
  wanted, where they ran on and were never restarted. A transition is neither held nor restarted.
- **The motion button stays on across reloads**: kept with the builder's other view settings, so trying motion out no
  longer means pressing it again after each reload.
- **Animations: a timeline instead of a column of inspectors**: a keyframes plays on its stage, is held at any moment
  with a slider from 0% to 100%, and marks each frame where it plays; one frame — the one picked — is edited at a time,
  and a frame is added where the playhead stands.

## Authoring

- **`insecure-url`: a file a page loads over `http://`**: an image's `src`, a frame's, a video's `poster`, a `srcset`
  entry, an address a plugin's attribute holds, a `url()` in a selector's rules or `customCss`, a remote font — on an
  https page each is mixed content, blocked or upgraded and warned of in the console. Warned (a page served over plain
  http loads it as written); a link may still lead to an `http://` page. Said by authoring, the MCP, the builder's Space
  Issues and the publish gate; the review checklist, the MCP guide and the CLI's plugin notes say it in a line.
