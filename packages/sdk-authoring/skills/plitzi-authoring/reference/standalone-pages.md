# The pages that stand in for the one asked

Three pages are drawn in another page's place: the 404 page for an address nothing answers, the maintenance page while
the space is under maintenance, and the unavailable page when it cannot be served. None has an address of its own,
each is one per space (the 404 page one per folder too), and a space without one answers in the server's words — or
the browser's.

## Which a space needs

| Page | Worth it when | Otherwise a visitor gets | `author` says |
| --- | --- | --- | --- |
| 404 (`notFound`) | Always: any site has addresses nobody wrote | A plain page added for it | `not-found-page` |
| Maintenance | Its pages ask its server — a server provider, a form, a flow's server step: the window its data or backends are changed in | Plitzi refuses to put it under maintenance; a server of your own answers its plain 503 | `maintenance-page` |
| Unavailable | Its pages are drawn with what a server provider answers — and always where one is `essential` | The browser's error with the server gone; the server's with its stores gone; empty sections | `unavailable-page`, `essential-unshown` |

A space that has no use for one declines it: `quiet: ['maintenance-page']` (or `'unavailable-page'`) on its home page.

**What they say, all three**: what happened, in the space's own words and look; that nothing the visitor had is lost;
when to come back, or the way back. The 404 page sits in the site's layout with a way home. The two 503 pages stand
alone — no layout, nothing that asks the server, nothing to press: they are drawn when the space's own parts are the
ones not working. Say why in its words: `{{ maintenance.message }}` and `{{ unavailable.reason }}`.

## The 404 page: an address nothing answers

```ts
{ id: 'not-found', name: 'Not found', type: 'notFound', layout: { id: 'site', slot: 'site-main' }, body: [ … ] }
```

- **`type: 'notFound'`** is the page of every address no other page answers — a mistyped link, a page taken down —
  sent with status 404, in the layout you give it, so the visitor is still on the site with a way back. What a page
  is, is its `type` (`'page'` when left out); a 404 page has no `slug`, no `nav`, and is never the home
  (`page-type-address`). A page at `slug: '*'` answers with a 200 (`page-slug-catch-all`).
- **One per folder, if a section wants its own.** In a folder (`folder: 'docs'`) it answers that folder's unknown
  addresses; the deepest folder's wins, the space's takes the rest. A page whose `flag` is off shows it too. Never two
  in one place — the space, or one folder: the router would pick one, so `author` refuses it (`not-found-twice`).
- **A space with none is given a plain one** — a title and a link home, in the home page's layout — and `author`
  suggests writing your own (`not-found-page`): say it in the space's words.
- **A page that exists but finds nothing** — `/products/:slug` for a slug no product has — is sent with 404 too when
  its server provider says so: `notFound: "{{ not (source.data.products|find('slug', navigation.routeParams.slug)) }}"`,
  one expression against its answer, on a `runtime: 'server'` provider of the page. When the record comes from a
  provider of its layout, which every page shares, the page says it: `notFound` on the page reads its server providers
  by name — `"{{ not (apiContainer_feed.data.products|find('slug', navigation.routeParams.slug)) }}"`. The page renders as
  written: show its "not found" part with `visible`.

## The maintenance page

```ts
{ id: 'maintenance', name: 'Maintenance', type: 'maintenance', body: [ … ] }   // no layout: it stands alone
```

- **`type: 'maintenance'`** is the page visitors are drawn at every address, sent with status 503 and never indexed,
  while the space (one environment of it) is under maintenance — and at none while it is open: no page to visit, no
  `slug`. One per space (`maintenance-page-twice`).
- **Nothing of the space runs while it is shown**, so it stands alone: no layout (`maintenance-page-layout` — a shell
  brings its navigation, sign-in and providers, which a visitor could only click and fail), no server element
  (`maintenance-page-server`: drawn without its data), and nothing to press — no form, no flow that asks the server,
  no link to the space's own pages, which show this page again (`maintenance-page-action`). The space's mark, its
  words, a picture, a link to another site. Its words can be the owner's of the day, with its own for a maintenance
  told nothing — `{{ maintenance.message|default('Back in a few minutes.') }}` — and `{{ maintenance.until }}`; what
  the owner did not say prints nothing.

## The unavailable page: the space cannot be served

```ts
{ id: 'unavailable', name: 'Back soon', type: 'unavailable', unavailableWhen: ['serverDown', 'providerFailed'], body: [ … ] }
```

- **`type: 'unavailable'`** is drawn in the page's place, at its address, with status 503 and never indexed, when the
  space cannot be served: its server unreachable (`serverDown`, kept by the browser and what stands in front),
  the space's data out of reach (`platformDown`, kept by the server), or a provider marked **`essential: true`**
  failing or answering nothing in time (`providerFailed`, `providerSlow`). `unavailableWhen` chooses; left out, every
  case. One per space (`unavailable-page-twice`); no `slug`.
- **A provider not marked essential arrives empty** where it fails; mark only what the page means nothing without —
  the payments of a checkout, not a blog's feed, nor one whose page already says it could not be read. Failing is its
  service down, erroring (5xx), timing out or turning requests away (429): a 404 or a 403 it answers is about the
  request, and draws the page as written. Essential is a `runtime: 'server'` provider's
  (`essential-not-server`), waited for whole; without an unavailable page drawn for its case it fails as any other
  (`essential-unshown`).
- **It has no data when shown**: no server provider on it (`unavailable-page-server`). Its words can say why:
  `{{ unavailable.reason }}` (`down`, `providerFailed`, `providerSlow`).
