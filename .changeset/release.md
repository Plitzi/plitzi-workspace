---
'@plitzi/cli': patch
---

## Builder

- **A tab's panels are its own**: the open panels were kept where every tab keeps its builder state, so another tab
  opening one — a person's, or following an agent there — took this tab's view with it: a sketch went back to the
  canvas with its icon still lit. Each tab keeps its own (in its session), and a new tab opens with the panels the last
  one left. The page's name in the header opens the Pages panel as the sidebar does.
- **Keyframes live in the style, beside the fonts** (`style.keyframes`), no longer as a block at the top of the space's
  `customCss`: compiled into the stylesheet with the rest, saved by their own mutations (`StyleSetKeyframes`,
  `StyleRemoveKeyframes`) and live events, and carried by a branch as the rest of the design — the Animations panel
  is no longer locked there. Keyframes written by hand in `customCss` are listed apart and moved in on the draft.
  **Stored spaces whose keyframes were written by the 0.40.6 editor keep them as CSS in `customCss`**: they still play,
  and the panel lists them to move in ("Edit … here").
- The Animations panel counts the space's CSS among what plays a keyframes ("Advanced style"), beside its classes: a
  space written as code plays most of its keyframes there, and they read as unplayed. Undo and redo of a keyframes, a
  branch's changes and Activity name them ("Keyframes").

## MCP

- `upsertKeyframes` / `deleteKeyframes` write the style's keyframes — a style operation, allowed on a branch — and read
  back in `plitzi://keyframes/{env}` (with the names still written by hand in `customCss`); the primer lists their
  names. They no longer appear in `plitzi://settings/{env}`. An `upsertKeyframes` of a hand-written name takes it out
  of `customCss`, on the draft only.

## Authoring

- A space's `keyframes` author into `style.keyframes`, and a decompiled space reads them back from there. New
  suggestion `custom-css-keyframes`: `@keyframes` written by hand in `customCss` that the space's `keyframes` can hold.
  `heavy-animation` reads both.
