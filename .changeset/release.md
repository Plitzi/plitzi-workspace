---
'@plitzi/cli': patch
---

A project's server says which `@plitzi/sdk-server` it is when it starts.

## Server

- **A project's server starts with a banner that names its build.** `yarn start` said `pages on …` and nothing of
  which `@plitzi/sdk-server` was running — the first thing asked of a self-hosted server that misbehaves. It now prints
  the version, the space, where it is read from (`local` — the project's `src/space` — or `cloud`, with the environment,
  a pinned revision and another server when `.env` names them), the mode (development or production, and the
  environment a space in the project is served as), the local address and the network's — or how to open it to one — and how long it took to answer, coloured on a
  terminal that takes colour (`NO_COLOR` turns it off). `tmp/dev-server.json` is unchanged: it is what a tool reads.

## CLI

- **`page check` says that it reads a page held still**, as a visitor who asked for less motion — an animation at its
  end, a `video` with `autoPlay` on its poster, a flow chained to `onVideoEnd` already run — in its help, the README and
  the skill. It always did; a run wrote a Playwright script of its own to check that case.
- **A project's `AGENTS.md` says when a page rebuilt from another site is done:** once
  `page shot <path> --compare <url>` at 1440 and 390 px shows no section worse than the original — `verify` knows
  nothing of the original.

## Builder

- **Typography's advanced rows have Smoothing (macOS).** Safari and Chromium on macOS thicken light text on a dark
  ground unless told `antialiased`, and Firefox there reads a property of its own: one choice writes both
  (`-webkit-font-smoothing` and `-moz-osx-font-smoothing`, as Tailwind's `antialiased` and `subpixel-antialiased` do),
  and Auto takes both away. Elsewhere neither does anything. The two were in the style vocabulary with no control that
  edits them; the vocabulary is what the inspector edits.

## Elements

- **A link no longer navigates when a control inside it cancelled the click.** A card that is a link with a button in
  it — a "Remove" in its menu — opened the page it leads to: the button's flow cancelled the click, the browser did
  not follow it, and the link's own handler navigated in place anyway. It now reads `defaultPrevented`, as
  react-router's own `Link` does; a control whose flow propagates (`propagateEvent: true`) leaves the link followed.

## Authoring

- **`css-property-unknown` no longer promises a property "until it is" in the vocabulary.** The vocabulary is what the
  builder's style inspector edits, and a property joins it only with its control there: standard CSS outside it is
  written in the space's `customCss`, under the element's class — the refusal and `authoring-errors.md` say so.
- **The skill says plainly that `bind`'s map takes a source's name and nothing else**: a binding with a template is
  `bindTemplate` in the array, and `{ source, template }` is `visible`'s object form only — a run wrote it in `bind`
  after using it in `visible`.
