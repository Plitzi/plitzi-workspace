---
'@plitzi/cli': patch
---

## Authoring

- **What a maintenance or an outage did not say prints nothing**: a page's `{{ maintenance.message }}`, with no message
  given, was shown as written — to every visitor the maintenance held, and in the copy a CDN keeps for when the server
  is gone. `maintenance` and `unavailable` are whole when the page is drawn, as a component's props are: a field left
  out prints nothing. The skill, the MCP's guide and `explain` write the message with words of the page's own for when
  there is none — `{{ maintenance.message|default('Back in a few minutes.') }}`.
