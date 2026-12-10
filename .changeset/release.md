---
'@plitzi/cli': patch
---

The unavailable page is drawn when the visitor navigates to the page it stands in for.

## SDK

- **A page navigated to that cannot be served is drawn as the space's unavailable page.** Opened, it was; followed from
  a link, the page whose essential provider failed was drawn without it: the navigation asks for its destination before
  it goes, and what the server said of it (`unavailable`) was read as said of the page being left, then dropped as the
  page changed. It is kept with the destination's payload (`rsc.unavailable`, beside `rsc.location`) and drawn as the
  visitor gets there, before the page is painted; a destination answered after the visitor got there (past the
  navigation's wait) is drawn as it answers.
