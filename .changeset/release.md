---
'@plitzi/cli': patch
---

## Authoring

- **What a maintenance or an outage did not say prints nothing**: a page's `{{ maintenance.message }}`, with no message
  given, was shown as written — to every visitor the maintenance held, and in the copy a CDN keeps for when the server
  is gone. `maintenance` and `unavailable` are whole when the page is drawn, as a component's props are: a field left
  out prints nothing. The skill, the MCP's guide and `explain` write the message with words of the page's own for when
  there is none — `{{ maintenance.message|default('Back in a few minutes.') }}`.

## Builder

- **Settings → Domains: everything of an address in one place.** Add a domain, see the DNS records to create and
  check them now, choose where it is served (Plitzi, or a copy on a provider), its automation (protected, deploy hook),
  its Content-Security-Policy in one section — its mode (Plitzi's default, report only, enforce or off), each directive
  kind by kind, scripts first, and what its own pages reported this week —, its https (HSTS) and the sites that may
  frame it, headers of its own (Response headers), and remove it — each address on a page of its own. A policy depends
  on what an address's pages load, so each domain of yours has its own, or Plitzi's default. Plitzi's own addresses
  (`*.plitzi.app`, previews) are Plitzi's to secure and enforce its policy: their page says so, and none of it is set
  there. Publish keeps publishing, its history and maintenance:
  a domain's settings, "Connect a domain you own" and the header's Domains open Settings there. Who may see a domain
  stays in Publish, written with what it serves.
- **Settings → Security**: each address as a row — its CSP mode, https, framing, directives and headers at
  a glance — opening its page in Domains; `security.txt` (moved from Search & AI) and the dev tools for visitors (moved
  from Advanced).
- A link opens a view of the builder at one of its sections: `?panel=settings&section=domains`.
- **The builder's modals are drawn inside its providers**: Publish read none of them — its "Connect a domain you own"
  and a domain's settings opened nothing over the canvas, and a version waiting for approval never offered "Ask for its
  review" (the reviews were out of its reach).
- A domain's "Where it is served" offers Save only once something differs from what it keeps.

## Server

- **A Content-Security-Policy of your own, kind by kind, and headers of your own, for every deployment**:
  `createServer`'s `security.contentSecurity` sets each directive — `script-src`, `default-src`, `connect-src`,
  `img-src`, `font-src`, `style-src`, `media-src`, `frame-src`, `worker-src`, `manifest-src`, `form-action`,
  `object-src`, `base-uri`, `upgradeInsecureRequests` — reported or enforced as `security.cspMode` says. `script-src` listed turns the page's scripts from `'strict-dynamic'` into a list: the render's nonce, the
  address, the origins of the server's own plugins (`PluginManager.remoteOrigins`) and what is listed, `'unsafe-eval'`
  and `'wasm-unsafe-eval'` among them; `object-src` and `base-uri` stay `'none'` until listed. `security.headers` adds
  headers to every response, over the defaults of the same name. A host adds its own through `space.resolve` (`SSRDeploymentSecurity.contentSecurity`,
  `.headers`). Both are checked as the server starts (`checkContentSecurity`, `checkResponseHeaders`,
  `@plitzi/sdk-kernel/http`): never `script-src 'none'`, which would stop the page itself, and no header something
  else sets — the policies, HSTS, framing, cookies, what the server says of what it sends — each refusal naming what
  sets it. Their words are `@plitzi/sdk-shared/responseSecurity`'s.
- **`security.scriptPolicy` is `security.cspMode`**, and a host's `SSRDeploymentSecurity.scriptPolicy` its `cspMode`:
  the mode of the whole Content-Security-Policy, scripts and every directive listed, not of the scripts alone. A rename
  with no alias — the old name is refused as the server starts, naming the new one; `plitzi upgrade --write` renames it
  where a file imports `@plitzi/sdk-server` or `@plitzi/sdk-kernel` (`cspModeOption`). `metering.scriptPolicyReport`
  keeps its name.

## Functions

- **tasks written as an object is refused by name**: `defineFunctions({ tasks: { 'garden.tip': … } })` failed as
  "object is not iterable". The build says the file, that tasks is a list, and the shape to write —
  `tasks: [{ namespace: 'garden', action: 'tip', title, params: {}, run }]` — and a task without its namespace and
  action is named by its place.

## Shared

- The builder's GraphQL documents for a space's domains and security: `SpaceSecurity`, `SpaceSetDomainSecurity`
  (`cspMode`, `contentSecurity`, `headers`), `SpaceAddDomain`, `SpaceVerifyDomain`, `SpaceRemoveDomain`; `SpaceTarget`
  says each domain's `dns` and `security`. `SpaceSecurity` says `plitziCspMode` and `serverCspMode`;
  `SpaceScriptPolicy` and `SpaceScriptPolicyReport` are `SpaceCspMode` and `SpaceCspReport`.
