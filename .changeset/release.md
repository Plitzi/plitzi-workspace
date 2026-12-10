---
'@plitzi/cli': patch
---

The unavailable page is marked in red in the builder, and its settings name the providers it is about.

## Builder

- **The unavailable page is marked in red in the Pages panel**, as what it stands for — the space not served as it
  should be — rather than in violet, which said nothing of it. The 404 page keeps amber, and the maintenance page sky.
- **The unavailable page's settings say which providers its last two cases are about**: the space's providers marked
  "Essential to the page", each with the page it is on — or that there is none, and how to make one — and what "too
  slow" is: the server's wait for a provider, 5 s unless the deployment sets another (`rsc.elementTimeoutMs`). That
  default is `DEFAULT_ELEMENT_TIMEOUT_MS` (`@plitzi/sdk-shared/schema`), beside `essentialServerElementsOf`.
