# A page from elsewhere

Markup the person hands you — another tool's HTML, a Bootstrap or Webflow page, a Tailwind block, a Markdown file — is
written again as the space's own elements and classes. Only what is theirs, or what they may reuse.

## Read the rules, do not recall them

- **HTML with its stylesheets** (Bootstrap, a theme, a site's own CSS): save it as an `.html` beside its stylesheets
  and run `npx plitzi page import ./page.html`. Its `styles.json` holds, for each set of the markup's classes
  (`a.btn.btn-primary`; an element with none under the nearest that has some, `.card h3`), the rules the browser
  computed — `rules` is what `styles(name, rules)` takes, per breakpoint, with the states. Name each class after what it
  is, not after the framework. `everywhere` is what every element takes; `varies` says its place decides: compare with
  `screens/`.
- **Tailwind classes**: `tw()`, and `createTw({ version: 3 })` for v3 — see [tailwind](tailwind.md).
- **Markdown**: `markdown(source)` draws it as written — headings, lists, tables, code.
- **Webflow**: its clipboard is JSON — `nodes` (each with `classes`, ids of `styles`) and `styles` (`styleLess`, and
  `variants` per breakpoint). A combo class is a family built from a plain object
  ([elements-and-styles](elements-and-styles.md)). A copy carries a variable's name, never its value, and none of the
  site's global styles: with the Webflow MCP connected, read them there — and a whole site (pages, CMS, assets).

## Breakpoints

Plitzi has three ranges and no others: `desktop` (base), `tablet` (48–64rem), `mobile` (≤48rem), and `compact` for
tablet and mobile. A width that is not an edge goes to the range it falls in:

| Source | Becomes |
| --- | --- |
| Tailwind `md:` / `lg:` | tablet and up / desktop — `sm:` (40rem) is refused: write it at `md:` |
| Bootstrap `md` (768px), `lg` (992px), `xl` | tablet edge / inside tablet: its rule at desktop, the narrower one under `compact` |
| Webflow `medium` (≤991px), `small` (≤767px), `tiny` (≤479px) | `compact` / `mobile` / `mobile` |

A max-width rule reaches every narrower width: what `medium` sets and `small` keeps is `compact`, not `tablet` alone
(`tablet-rule-skips-mobile`).

## No reset

A Plitzi page has no reset: each element is drawn with rules of its own — a heading's margins, a paragraph's —
`npx plitzi explain <element>` says which. A source that sets one to 0 says so in `styles.json`; write the 0.

## Done

The page at each width against the source's, no section worse — `npx plitzi page shot <path> --compare <url> --width
1440,768,390` in the project, or against `screens/` — and every word as written.
