---
'@plitzi/cli': patch
---

A server provider's error says the status its address answered, and every page drawn says where its time went.

## Server

- **A server provider's error says the status its address answered, as a browser provider's does.** A provider with
  `runtime: 'server'` and a `query` that answered 404 told `onApiError` nothing of it: the page server turned any
  answer that was no success into an element left out, and a flow's condition on `status` never held. The status now
  travels with the failure in every deployment (`RSC_FAILED_STATUS` beside `RSC_FAILURE`) — never the answer's body,
  which stays on the server — and the provider's answer, `onApiError` and its bindings read it (`status`); its message
  says "The data provider answered 404". What counts as a failure, what is logged and what is cached are unchanged.
- **Every page the server draws says where its time went, in production too.** `Server-Timing` was sent only while
  developing; it now goes out with every page drawn — each middleware, the render's phases (`schema`, `plugins`,
  `rsc`, `react`…) and `total` — so a proxy can log it per space and tell slow data from a heavy page from Plitzi. A
  page served kept says nothing of a render it did not do, and the one-line summary is logged only while developing.
  It costs a few clock reads a page; a deployment that would rather not show it to visitors hides it at its proxy
  (`proxy_hide_header Server-Timing`), as Plitzi's does.
