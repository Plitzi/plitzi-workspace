---
'@plitzi/cli': patch
---

## Builder

- **A tab's panels are its own**: the open panels were kept where every tab keeps its builder state, so another tab
  opening one — a person's, or following an agent there — took this tab's view with it: a sketch went back to the
  canvas with its icon still lit. Each tab keeps its own (in its session), and a new tab opens with the panels the last
  one left. The page's name in the header opens the Pages panel as the sidebar does.
