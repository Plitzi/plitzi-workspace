// A page of a test runner's session, drawn in the server's test page: its window said there before any script of its own
// runs, so its clock is held and what it asks is watched from the first of them (createFrameVisit).
if (window.parent !== window) {
  window.parent.plitziTests?.born(window);
}
