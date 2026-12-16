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

- **Settings → Domains: everything of a domain in one place.** Add a domain, see the DNS records to create and check
  them now, choose where it is served (Plitzi, or a copy on a provider), its automation (protected, deploy hook), what
  its pages are held to and remove it — each domain on a page of its own. Publish keeps publishing, its history and
  maintenance: a domain's settings button, "Connect a domain you own" and the header's Domains open Settings there.
  Who may see a domain stays in Publish, written with what it serves.
- **Settings → Security**: the script policy every page of the site keeps to (Plitzi's default, report only, enforce or
  off) with what it reported this week, `security.txt` (moved from Search & AI) and the dev tools for visitors (moved
  from Advanced). A domain's own https (HSTS), script policy and the sites that may frame it are on its page in
  Domains.
- A link opens a view of the builder at one of its sections: `?panel=settings&section=domains`.

## Shared

- The builder's GraphQL documents for a space's domains and security: `SpaceSecurity`, `SpaceSetScriptPolicy`,
  `SpaceSetDomainSecurity`, `SpaceAddDomain`, `SpaceVerifyDomain`, `SpaceRemoveDomain`; `SpaceTarget` says each
  domain's `dns` and `security`.
