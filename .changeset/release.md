---
'@plitzi/cli': patch
---

The unavailable page is marked in red in the builder and its settings name the providers it is about; `author` offers the
maintenance and unavailable pages where a space is worth them.

## Builder

- **The unavailable page is marked in red in the Pages panel**, as what it stands for — the space not served as it
  should be — rather than in violet, which said nothing of it. The 404 page keeps amber, and the maintenance page sky.
- **The unavailable page's settings say which providers its last two cases are about**: the space's providers marked
  "Essential to the page", each with the page it is on — or that there is none, and how to make one — and what "too
  slow" is: the server's wait for a provider, 5 s unless the deployment sets another (`rsc.elementTimeoutMs`). That
  default is `DEFAULT_ELEMENT_TIMEOUT_MS` (`@plitzi/sdk-shared/schema`), beside `essentialServerElementsOf`.

## Server

- **An essential provider whose service answers the request is not failing.** Any answer but a 2xx drew the
  unavailable page: a record not there (404) or a visitor not let in (401, 403) was said as the service being down.
  Failing is no answer, a 5xx, a 408 or a 429 (`SSRRscData.failed`); another 4xx draws the page as written — its
  `notFound`, its refusal.

## Authoring

- **The maintenance and unavailable pages are suggested where a space is worth them**, as the 404 page is
  (`not-found-page`): `maintenance-page` to a space whose pages ask its server — a server provider, a form, a flow's
  server step — which Plitzi refuses to put under maintenance without one; `unavailable-page` to one whose pages read
  server providers (with an essential one, `essential-unshown` warns instead). Declined with `quiet` on the home page.
  The skill's new `standalone-pages` reference says which of the three a space needs and how each is written (moved out
  of `layouts`), the MCP guide says it in a line each, and the catalog template has both pages.
