---
'@plitzi/cli': patch
---

A server provider's action answer reused for its `cacheSeconds` is kept once for every replica, not once a process; a
page's deferred sections are asked for in one request; authoring suggests how a page should load its pictures.

## Actions

- **The renders' reused answers are shared through the deployment's Redis** (`redis`, under `<prefix>render:`). A
  render trigger's `cacheSeconds` kept its answer per process: eight page servers computed an hour-long answer eight
  times, again after every restart — a GitHub star count spent the site's sixty unauthenticated calls an hour. A
  replica that never ran it now reads the one another kept, until that one's own end. Best-effort: Redis not answering
  is the answer computed where it was asked, as before. The in-flight join stays per process.

## SDK

- **A page's deferred sections are asked for in one request.** Each deferred server element asked for its own answer
  as it mounted — four on Plitzi's home were four `/_rsc` requests for one answer, each running its action on whichever
  page server it reached. The elements asking in one turn now go out together (`ids=<a>,<b>`), each said to be
  refreshing from the moment it asked; a refresh of another kind, or a cancel, sends or drops what was queued first,
  so the newer question still wins.

## Server

- **A page's `Link` says the space's stylesheet and its fonts, not only the SDK's.** The space's stylesheet is most of
  what a large space's first paint waits for (Plitzi's site: 572 KB), and the fonts' stylesheet and files were found
  only once the head was parsed. Known once the space is read, they are said on the page's response and kept with it,
  where a CDN that turns `Link` into `103 Early Hints` (Cloudflare's Early Hints) hints the next visitor with all of it.


## Authoring

- **Authoring suggests how a page loads its pictures**, as Lighthouse weighs them:
  - `first-image-not-prioritized`: a page's first sizeable picture with nothing on the page asked for first, or one
    loaded lazily.
  - `images-not-lazy`: the pictures after it still fetched as the page opens.
  - `image-without-size`: a picture that keeps no room before it arrives (no `width`/`height`, no `aspect-ratio` or
    sized box in its class).
  - `image-sizes-default`: a picture drawn at a fixed width with `sizes` left `100vw`, one suggestion per `sizes` to
    write.

  Avatars, icons, vectors and what starts hidden are left out. Like every suggestion, these are advice: they reach
  `author`, the MCP and the builder's Space Issues, and `quiet` silences one.
