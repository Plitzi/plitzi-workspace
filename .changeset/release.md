---
'@plitzi/cli': patch
---

## Builder

- **The space's own animations are motion too**: the canvas holds them still with the declared motion while editing,
  and the header's motion button — and the dev tools' Replay — plays them again from the start with it, as often as
  wanted, where they ran on and were never restarted. A transition is neither held nor restarted.
