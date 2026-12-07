---
'@plitzi/cli': patch
---

A server provider's error says the status its address answered.

## Server

- **A server provider's error says the status its address answered, as a browser provider's does.** A provider with
  `runtime: 'server'` and a `query` that answered 404 told `onApiError` nothing of it: the page server turned any
  answer that was no success into an element left out, and a flow's condition on `status` never held. The status now
  travels with the failure in every deployment (`RSC_FAILED_STATUS` beside `RSC_FAILURE`) — never the answer's body,
  which stays on the server — and the provider's answer, `onApiError` and its bindings read it (`status`); its message
  says "The data provider answered 404". What counts as a failure, what is logged and what is cached are unchanged.
