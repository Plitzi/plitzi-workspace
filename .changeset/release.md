---
'@plitzi/cli': patch
---

A kept page is drawn again when the deployment would draw it otherwise, and a page with its providers' data is kept
seconds in every environment.

## Server

- **A kept page drawn with what no longer holds is drawn again.** The badge, the quota's notices and the analytics key
  a deployment's meter decides are drawn into the page, and change with no write to the space — a plan that removes the
  badge, a quota spent or reset, a key rotated. A kept page was served with the old ones until its TTL ran out; each
  hit now compares what the page was drawn with to what the meter says, and draws it again when they differ, counting
  the visit once. The shared page store's envelope is `v3` (it carries that), so a replica of the release before reads
  the new pages as none, and the other way round.
- **The pages are shared under the SDK they load.** A replica of the build before, still finishing a rollout, kept its
  pages where the new build read them: drawn for the old SDK, served with the new for a whole TTL.
- **`cache.draftDataTtlMs` is `cache.dataTtlMs`, for every environment, 15 s by default.** A published page drawn with
  its server providers' data was kept the cache's whole TTL — minutes of old data; it is kept these seconds now, as the
  draft's were. A page whose data is all deferred is the space alone, kept the whole TTL.

- **One copy of a space's document per process, and one per deployment.** The page server kept the space twice — the
  holder by `space.version` (`withHeldDocuments`) and its own TTL cache (`caches.offlineData`, gone with its keys) —
  and a replica that did not hold it asked the space's store, however many held it already. The holder is the one
  copy: by a byte budget (`HELD_BYTES`, 64 MB) rather than 32 documents, read by every render, RSC read, stylesheet and
  icon face; `space.held` answers what it holds, its version asked within `HELD_CHECKED_MS` (5 s), asking nothing (what
  a page served from the cache asks for its audiences: it asked the store on every hit, and waited its whole timeout
  while the store was gone). Beside each document Redis keeps the version its space was last read at: a process that
  holds nothing of a space while its store cannot say what it is at (started during an outage) serves that one. Given `redis`, each document is shared there by its version
  (`SHARED_DOCUMENT_TTL_S`), so the store is asked once per version for the whole deployment, and a replica started
  while it is gone renders what Redis keeps. `withSpaceReads` takes `{ redis }` for it.

- **A page waiting for its server providers is kept as a shell, and each visit draws only their branches.**
  React's partial prerender (`react-dom/static`): the page is drawn with every provider it waits for left out
  (`RSC_POSTPONED`, each server element in a boundary of its own), the shell and a few hundred bytes of state kept the
  cache's whole TTL — in the shared store too (envelope `v4`), so any replica resumes it — and a visit draws those
  branches alone with what the providers answer then (`resume`) — put in their place before the page leaves, the
  page React draws in one pass (`spliceBranches`), never streamed after it for a script to move — their answers beside the page
  (`#plitzi-rsc-answers`) for the browser to hydrate with. What a visit drew is reused for `cache.dataTtlMs` (15 s),
  one draw at a time. No answer is ever kept in the shell; the rest of the page is drawn once per TTL.
  Each provider drawn apart is in a boundary of its own on the page server alone (`SSRRscData.drawnApart`, the outermost
  only), and the page leaves without it: what the browser hydrates is the page as one render, with no boundary — one
  there hydrated its content after the rest of the page, whose effects had moved the stores it read (#418).
  What React writes beside a branch for the browser to fetch early (an image's `<link rel="preload">`) goes in the head;
  anything else it does not read, and the page is prepared again postponing nothing and drawn whole, said in the log.
  A visit whose branches cannot be drawn (a store the providers read gone) is served the last page drawn for the shell.
  `cache.postponeData` (default true) turns it off; a page whose head or status reads a provider, or one streamed, is
  kept with its answers for `cache.dataTtlMs` as before.

- **A page of its own for when the space cannot be served.** A new page type, `unavailable` — one per space, written
  like any page (the builder's Pages panel, `upsertPage { pageType: "unavailable" }`, `type: 'unavailable'`) — is
  drawn in the page's place, at its address, with a 503, `Retry-After` and `X-Plitzi-Unavailable: <reason>`, in the
  cases its `unavailableWhen` chooses (every one when left out): the server cannot be reached (`serverDown`: the
  browser's offline worker keeps it before the maintenance copy, and `/_plitzi/unavailable` answers it to a proxy or a
  CDN as `/_plitzi/maintenance` does), the server cannot read nor resolve the space (`platformDown`: it keeps a copy of
  its own, in memory and in Redis for every replica), or a server provider marked `essential: true` failed or answered
  nothing within its budget (`providerFailed`, `providerSlow`). A provider not marked arrives empty as before; an
  essential one is never deferred. The page reads why from the global source `unavailable` (`on`, `reason`,
  `providers`). The linter says the misuses: `unavailable-when`, `unavailable-page-twice`, `unavailable-page-server`,
  `essential-not-server`, `essential-unshown`.

## SDK

- **A page rendered with `render()` and a `webKey` runs its server elements, actions and channels.** It was told none of
  where they answer (`server.ssr` came only in a drawn page's bootstrap), and could not name its space there: its server
  elements stayed empty, its flows' server steps inert, its channels closed. `/_plitzi/space.json` answers them beside the
  space (`endpoints`, one function with the bootstrap's: `pageEndpointsOf`); the page sends its key with each call
  (`withServerCredential`, `serverCredential` in the store) and listens on the stream, and the page server and a worker
  answer the key's origins (`renderGrantPreflightStage`, `renderGrantCorsStage` in `@plitzi/sdk-kernel/http`). A
  plugin's own route (`usePluginRoute`) is a URL its code fetches itself: on such a page it sends no key yet.

- **A page rendered with `render()` and a `webKey` draws its space again.** Its state before the server answered was
  said as a space with no schema, and since the space in parts (0.39.x) every page that asked for its space threw as it
  mounted (`Cannot read properties of undefined (reading 'parts')`) and drew nothing. Until there is a space there is
  none, and nothing reads one.

- **The SDK finds its own files beside it.** The stylesheets of the `iframe` and `shadow` render modes, the icons and
  the dev tools' panel were asked at the page's root (`/plitzi-sdk.css`): a page loading the SDK from a CDN or a
  sub-path drew them unstyled, and `sdkStylePath` was never read. They resolve beside the running `plitzi-sdk.js` now
  (`modules/App/sdkAssets.ts`); `sdkIconsStylePath` and `sdkDevToolsStylePath` still say where when a bundler moved it.

- **What a run writes of the space's data is on its pages from the next visit.** A write to the space's `kv` — the
  tenant's keys, or the space's — dropped nothing: the pages and answers kept of it showed the old data until their TTL,
  though the action said "on your page from the next visit" (Turnero's menu). The run tells the page server
  (`PageEngine.dataChanged`, `action.onDataChanged`), which drops that space's — that tenant's — on every replica; a
  worker says it on the page cache bus (`SPACE_DATA_TOPIC`, `pageCacheBusOf` in `@plitzi/sdk-kernel/engine`). A render's
  own writes are not said: a page counting its views would drop itself on every one.

- **A space whose people cannot be reached is drawn for nobody signed in.** On a space that signs its own people in,
  every request asks for its auth (`adapters.users.spaces`); where its store did not answer, every page of it failed for
  every visitor. Its pages are now drawn for nobody signed in — never as the deployment's people, a realm apart — and
  its flows under `auth.basePath` answer 503 (`accounts_unavailable`), said in the log once a minute per space.

## Migrations

- `dataTtlOption`: renames `draftDataTtlMs` to `dataTtlMs` where a file imports `@plitzi/sdk-server`
  (`plitzi upgrade migrations`).
