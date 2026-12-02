---
'@plitzi/cli': patch
---

A page is sent without waiting for a server provider that can wait.

## Server data

- **`defer: true` on a `runtime: 'server'` provider sends the page without waiting for it.** It is still resolved on
  the server — its secrets and its action's `cacheSeconds` stay there — but asked by the browser once the page is up,
  once its `when` holds and with the input it holds — an input that changes asks again over the request in flight; until it lands it is loading (`isLoading`, its `loadingSlot`). For a section that is slow and
  can wait (a count read from another site, a report); the page's title, its `notFound` and what a search engine reads
  come only from the providers it waits for. Over the MCP, `defer` on `upsertElement`/`patchElement`.
- **The page waits at most 500 ms for a server provider with no `defer` of its own** (`rsc.deferAfterMs`); one slower
  is sent after the page the same way, the browser joining the run still going on the server. One past its budget
  (`rsc.elementTimeoutMs`) is sent after the page too, where its section used to arrive empty. `defer: false` waits to
  the budget — for what a search engine must read; what the page's title, JSON-LD or `notFound` reads is always waited
  for. In the builder, "Wait for its data" in an element's settings; an api container
  turned to a browser request drops it.
- **Authoring:** `element-defer` refuses `defer` off the server; `page-template` and `not-found-in-browser` refuse a
  page's head or status read from a deferred provider; `deferred-awaited` warns about a provider the page waits for that
  reads a deferred one — the page waits for it anyway.
- **`page check --ssr`** does not report what a deferred provider holds as missing from the server's HTML.
- **A deployment's own `getRscData`:** `ids` absent now means what the page waits for (`awaitedServerElements`); a
  deferred element is only ever asked by id. Answering it anyway is harmless.
